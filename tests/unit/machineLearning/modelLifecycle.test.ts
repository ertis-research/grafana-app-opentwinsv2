import { defaultModelTab, hasKmlopsTraining, hasTrainedVersion, isDeployFailed, isOperationDeleting, isOperationInProgress, isOperationPending, operationColor, modelStage, operationStep, ownedByModel, pickShownTab, summarizeDeployError } from 'pages/machineLearning/models/list/modelLifecycle';
import type { DeployedModel, DeployingOp } from 'services/bentloyService';
import type { Experiment, Run } from 'services/mlServices';

const run = (id: string, status: string): Run =>
  ({ id, runId: id, status, source: 'mlflow', experimentId: '1', metrics: {}, params: {}, tags: {} }) as Run;
const experiment = (source: string, status?: string, statusReason?: string): Experiment =>
  ({ id: 'pump', experimentName: 'pump', source, status, statusReason, dependencies: [] }) as Experiment;
const deployment = (runId?: string): DeployedModel => ({ id: 'model-pump', serviceName: 'model-pump', runId }) as DeployedModel;
const operation = (status: string, runId = 'r2', error?: string): DeployingOp => ({ id: `op-${status}`, status, deployedName: 'pump-v2', runId, error }) as DeployingOp;

describe('modelStage', () => {
  it('follows kMLOps while it prepares the training', () => {
    expect(modelStage(experiment('local', 'queued'), [], [], []).id).toBe('queued');
    expect(modelStage(experiment('local', 'launching_job'), [], [], []).id).toBe('queued');
    expect(modelStage(experiment('local', 'training'), [], [], []).id).toBe('training');
  });

  it('follows the status of experiments that only exist in MLflow', () => {
    expect(modelStage(experiment('mlflow', 'training'), [], [], []).id).toBe('training');
  });

  it('shows a failed training with its reason when there is no version', () => {
    const stage = modelStage(experiment('local', 'failed', 'The training pod ran out of memory'), [], [], []);
    expect(stage).toMatchObject({ id: 'trainingFailed', steps: ['failed', 'pending', 'pending', 'pending'] });
    expect(stage.description).toBe('The training failed: The training pod ran out of memory');
    expect(modelStage(experiment('local', 'failed'), [], [], []).id).toBe('trainingFailed');
  });

  it('does not block a model with finished versions when the latest training failed', () => {
    const stage = modelStage(experiment('local', 'failed', 'out of memory'), [run('r2', 'FINISHED')], [], []);
    expect(stage.id).toBe('readyToDeploy');
    expect(stage.note).toBe('The latest training failed: out of memory. The earlier versions can still be used.');
  });

  it('notes a cancelled training that is still being cleaned up', () => {
    const stage = modelStage(experiment('local', 'cancelled'), [run('r2', 'FINISHED')], [], []);
    expect(stage.id).toBe('readyToDeploy');
    expect(stage.note).toMatch(/cleaned up.*retries/);
    expect(modelStage(experiment('local', 'cancelled'), [], [], [])).toMatchObject({ id: 'noVersions', note: expect.stringMatching(/cleaned up/) });
  });

  it('shows a version being trained, even when older ones exist', () => {
    expect(modelStage(experiment('mlflow', 'completed'), [run('r3', 'RUNNING'), run('r2', 'FINISHED')], [deployment('r2')], []).id).toBe('training');
  });

  it('walks the deploy steps', () => {
    const runs = [run('r2', 'FINISHED')];
    expect(modelStage(undefined, runs, [], []).id).toBe('readyToDeploy');
    const deploying = modelStage(undefined, runs, [], [operation('pushing')]);
    expect(deploying).toMatchObject({ id: 'deploying', steps: ['done', 'done', 'current', 'pending'] });
    expect(deploying.description).toMatch(/uploading the image/);
    expect(modelStage(undefined, runs, [], [operation('failed', 'r2', 'image too large')]).description).toMatch(/image too large/);
    expect(modelStage(undefined, runs, [deployment('r2')], [operation('ready')])).toMatchObject({ id: 'inService', steps: ['done', 'done', 'done', 'done'] });
  });

  it('tells when the latest training failed but an earlier version still works', () => {
    const stage = modelStage(undefined, [run('r3', 'FAILED'), run('r2', 'FINISHED')], [], []);
    expect(stage.id).toBe('readyToDeploy');
    expect(stage.note).toMatch(/earlier versions/);
    expect(modelStage(undefined, [run('r1', 'KILLED')], [], []).id).toBe('trainingFailed');
    expect(modelStage(experiment('mlflow', 'completed'), [], [], []).id).toBe('noVersions');
    expect(modelStage(experiment('local', 'archived'), [], [], []).description).toMatch(/"archived"/);
  });
});

describe('hasTrainedVersion', () => {
  it('needs a version that finished training', () => {
    expect(hasTrainedVersion([run('r2', 'RUNNING'), run('r1', 'FAILED')])).toBe(false);
    expect(hasTrainedVersion([run('r2', 'RUNNING'), run('r1', 'finished')])).toBe(true);
  });
});

describe('hasKmlopsTraining', () => {
  const withFields = (fields: Partial<Experiment>): Experiment => ({ ...experiment('mlflow', 'completed'), ...fields }) as Experiment;

  it('is false for a model registered directly in MLflow', () => {
    expect(hasKmlopsTraining(undefined, false)).toBe(false);
    expect(hasKmlopsTraining(experiment('mlflow', 'completed'), false)).toBe(false);
  });

  it('does not count a failed status that kMLOps derived for an MLflow-only model', () => {
    expect(hasKmlopsTraining(withFields({ status: 'failed', statusReason: 'No successful run in MLflow', internalId: null as unknown as undefined }), false)).toBe(false);
  });

  it('counts a failed job that kMLOps launched, even without configuration or dataset', () => {
    expect(hasKmlopsTraining(withFields({ status: 'failed', internalId: '2938208a' }), false)).toBe(true);
  });

  it('is true with a stored configuration or dataset', () => {
    expect(hasKmlopsTraining(withFields({ config: { input_features: [] } }), false)).toBe(true);
    expect(hasKmlopsTraining(withFields({ csvFilename: 'pump.csv' }), false)).toBe(true);
  });

  it('is true while training or when logs were kept', () => {
    expect(hasKmlopsTraining(experiment('mlflow', 'training'), false)).toBe(true);
    expect(hasKmlopsTraining(experiment('mlflow', 'completed'), true)).toBe(true);
  });
});

describe('tab selection', () => {
  const order = ['training', 'version', 'deployments'] as const;

  it('opens on the versions when there are some, else on the training', () => {
    expect(defaultModelTab([run('r1', 'FINISHED')])).toBe('version');
    expect(defaultModelTab([])).toBe('training');
  });

  it('keeps an available tab and falls back to the first available one otherwise', () => {
    expect(pickShownTab('version', order, {})).toBe('version');
    expect(pickShownTab('version', order, { version: 'No version' })).toBe('training');
    expect(pickShownTab('version', order, { version: 'x', training: 'y' })).toBe('deployments');
    expect(pickShownTab('version', order, { version: 'x', training: 'y', deployments: 'z' })).toBe('version');
  });
});

describe('deployments of a model', () => {
  it('keeps only those of its versions, leaving out the ones Bentloy reports no version for', () => {
    expect(ownedByModel([deployment('r2'), deployment('other'), deployment(undefined)], [run('r2', 'FINISHED')])).toHaveLength(1);
  });

  it('describes the Bentloy steps', () => {
    expect(operationStep('building')).toBe('Building the image of the model');
    expect(isOperationInProgress(operation('deploying'))).toBe(true);
    expect(isOperationInProgress(operation('ready'))).toBe(false);
  });
});

describe('summarizeDeployError', () => {
  const reason = '[kaniko] error checking push permissions: UNAUTHORIZED: unauthorized to access repository: bentloy-test-2/model-x, action: push';

  it('keeps short errors as they are', () => {
    expect(summarizeDeployError('  image too large ')).toBe('image too large');
  });

  it('picks the reason out of a build log flattened into one line', () => {
    const log = `${'Downloading pydantic-2.14.4-py3-none-any.whl (494 kB) '.repeat(40)}Prepared model build context ${reason}`;
    expect(summarizeDeployError(log)).toBe(reason);
  });

  it('starts at the line of the last error of a multiline log', () => {
    const log = `${'Collecting something\n'.repeat(40)}Step 3\nERROR: could not push\nexit 1`;
    expect(summarizeDeployError(log)).toBe('ERROR: could not push\nexit 1');
  });

  it('keeps the end of a long log without errors', () => {
    expect(summarizeDeployError('x'.repeat(1000))).toMatch(/^…x{500}$/);
  });
});

describe('operations being deleted', () => {
  it('labels deleting and delete_failed', () => {
    expect(operationStep('deleting')).toBe('Deleting');
    expect(operationStep('delete_failed')).toBe('Delete failed');
  });

  it('treats a deleting operation as pending but not as a deploy in progress or failed', () => {
    expect(isOperationInProgress(operation('deleting'))).toBe(false);
    expect(isOperationDeleting(operation('deleting'))).toBe(true);
    expect(isOperationPending(operation('deleting'))).toBe(true);
    expect(isOperationPending(operation('ready'))).toBe(false);
    expect(isDeployFailed(operation('deleting'))).toBe(false);
    expect(isDeployFailed(operation('delete_failed'))).toBe(false);
  });

  it('does not show a deploying or failed stage for them', () => {
    expect(modelStage(experiment('local', 'completed'), [run('r2', 'FINISHED')], [], [operation('deleting')]).id).toBe('readyToDeploy');
    expect(modelStage(experiment('local', 'completed'), [run('r2', 'FINISHED')], [], [operation('delete_failed', 'r2', 'x')]).id).toBe('readyToDeploy');
    expect(modelStage(experiment('local', 'completed'), [run('r2', 'FINISHED')], [deployment('r2')], [operation('deleting')]).id).toBe('inService');
  });

  it('colours the statuses', () => {
    expect(operationColor('ready')).toBe('green');
    expect(operationColor('failed')).toBe('red');
    expect(operationColor('delete_failed')).toBe('red');
    expect(operationColor('deleting')).toBe('orange');
    expect(operationColor('building')).toBe('blue');
  });
});
