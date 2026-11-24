import type { DeployedModel, DeployingOp } from 'services/bentloyService';
import type { Experiment, Run, TrainingStatus } from 'services/mlServices';

/*
 * Where a model is in the Machine Learning workflow: train → a version is ready → deploy → in service.
 *
 * The state comes from three services, each with its own vocabulary:
 * - kMLOps, for every experiment: queued → launching_job → training → completed, or failed (with a reason in
 *   `status_reason`) or cancelled. kMLOps follows the training Job, so a failed training is reported. For
 *   experiments that only exist in MLflow it derives the status from the runs. "cancelled" is only visible
 *   while the cleanup of a cancellation waits for a retry.
 * - MLflow, for every version (run): SCHEDULED, RUNNING, FINISHED, FAILED, KILLED.
 * - Bentloy, for every deployment: queued → building → pushing → deploying → ready, or failed
 *   (deleting / delete_failed while it is removed).
 * Users see a single stage in plain words instead.
 */

export type LifecycleStepState = 'done' | 'current' | 'failed' | 'pending';

/** Steps of the workflow, in order. */
export const LIFECYCLE_STEPS = ['Train', 'Version ready', 'Deploy', 'In service'] as const;

export type ModelStageId = 'queued' | 'training' | 'unknown' | 'trainingFailed' | 'noVersions' | 'readyToDeploy' | 'deploying' | 'deploymentFailed' | 'inService';

export interface ModelStage {
  id: ModelStageId;
  label: string;
  description: string;
  tone: 'info' | 'success' | 'warning' | 'error';
  /** State of each of {@link LIFECYCLE_STEPS}. */
  steps: [LifecycleStepState, LifecycleStepState, LifecycleStepState, LifecycleStepState];
  /** Something to know besides the stage, e.g. that the latest training failed but an older version works. */
  note?: string;
}

const RUNNING_RUN_STATES = ['RUNNING', 'SCHEDULED'];
/** kMLOps statuses before its training Job starts running. */
const KMLOPS_QUEUED_STATES = ['queued', 'launching_job'];
/** kMLOps statuses this view understands; any other one is shown as kMLOps reports it. */
const KMLOPS_KNOWN_STATES = [...KMLOPS_QUEUED_STATES, 'training', 'completed', 'failed', 'cancelled'];
const FAILED_RUN_STATES = ['FAILED', 'KILLED'];
const FINISHED_RUN_STATE = 'FINISHED';

/** Bentloy deploy steps, in order; `ready` is the end. */
export const DEPLOY_STEPS = ['queued', 'building', 'pushing', 'deploying', 'ready'] as const;
const DEPLOY_IN_PROGRESS = ['queued', 'building', 'pushing', 'deploying'];
/** Bentloy statuses of failed operations, which have a reason in `error` and a full log. */
export const FAILED_OPERATION_STATES = ['failed', 'delete_failed'];

const OPERATION_DESCRIPTIONS: Record<string, string> = {
  queued: 'Waiting to start',
  building: 'Building the image of the model',
  pushing: 'Uploading the image to the registry',
  deploying: 'Starting the model service',
  ready: 'Serving predictions',
  failed: 'The deployment failed',
  deleting: 'Deleting',
  delete_failed: 'Delete failed',
};

/** What a Bentloy operation is doing, in plain words. */
export const operationStep = (status: string): string => OPERATION_DESCRIPTIONS[status.toLowerCase()] ?? status;

/** A deploy still moving forward. A `deleting` operation is not one: it is being removed, not deployed. */
export const isOperationInProgress = (operation: DeployingOp) => DEPLOY_IN_PROGRESS.includes(operation.status.toLowerCase());

/** An operation Bentloy is removing from its history (`delete_operation` is asynchronous). */
export const isOperationDeleting = (operation: DeployingOp) => operation.status.toLowerCase() === 'deleting';

/** Whether the operation will still change by itself, so the view must keep refreshing. */
export const isOperationPending = (operation: DeployingOp) => isOperationInProgress(operation) || isOperationDeleting(operation);

/** Whether a deploy ended in failure. A failed deletion (`delete_failed`) says nothing about the deployment. */
export const isDeployFailed = (operation: DeployingOp) => operation.status.toLowerCase() === 'failed';

/** Badge colour of an operation status. */
export const operationColor = (status: string): 'green' | 'red' | 'orange' | 'blue' => {
  const normalized = status.toLowerCase();
  if (normalized === 'ready') {
    return 'green';
  }
  if (FAILED_OPERATION_STATES.includes(normalized)) {
    return 'red';
  }
  return normalized === 'deleting' ? 'orange' : 'blue';
};

const runStatus = (run: Run) => run.status.toUpperCase();

/**
 * Deployments and operations of the model: those of one of its versions. Bentloy already filters them by
 * model; this also covers gateways too old to do it, which return those of every model.
 */
export function ownedByModel<T extends { runId?: string | null }>(items: T[], runs: Run[]): T[] {
  const runIds = new Set(runs.map((run) => run.id));
  return items.filter((item) => typeof item.runId === 'string' && runIds.has(item.runId));
}

/** Bentloy cuts its reasons to 500 characters: those are shown as they are. */
const MAX_ERROR_SUMMARY = 500;
const ERROR_LINE_SEARCH = 200;

/**
 * The part of a Bentloy error that says what went wrong. Bentloy reports a short reason, but older gateways
 * report a failed image build with its whole log (pip downloads included); its last "error" is the actual
 * reason, e.g. "[kaniko] error checking push permissions ...".
 */
export function summarizeDeployError(error: string): string {
  const text = error.trim();
  if (text.length <= MAX_ERROR_SUMMARY) {
    return text;
  }
  const lastErrorAt = [...text.matchAll(/\berror\b/gi)].pop()?.index;
  if (lastErrorAt === undefined) {
    return `…${text.slice(-MAX_ERROR_SUMMARY)}`;
  }
  const lineStart = text.lastIndexOf('\n', lastErrorAt) + 1;
  let start = lineStart;
  // Logs flattened into one line: start at the word, keeping a "[tool]" prefix before it
  if (lastErrorAt - lineStart > ERROR_LINE_SEARCH) {
    const prefix = /\[[^\]\s]+\]\s*$/.exec(text.slice(lineStart, lastErrorAt));
    start = lastErrorAt - (prefix?.[0].length ?? 0);
  }
  const summary = text.slice(start).trim();
  return summary.length > MAX_ERROR_SUMMARY ? `${summary.slice(0, MAX_ERROR_SUMMARY)}…` : summary;
}

/** Whether the model has a version that finished training, the only kind that can be deployed. */
export const hasTrainedVersion = (runs: Run[]) => runs.some((run) => runStatus(run) === FINISHED_RUN_STATE);

const ACTIVE_TRAINING_STATUSES: TrainingStatus[] = ['queued', 'launching_job', 'training'];

/** Whether a training is in progress (it can be cancelled and its logs keep changing). */
export const isTrainingActive = (status: string | undefined): boolean => ACTIVE_TRAINING_STATUSES.includes(status as TrainingStatus);

/** The experiment and the logs endpoint of kMLOps now share one vocabulary. */
export const isExperimentTrainingActive = isTrainingActive;

/**
 * Whether kMLOps trained the model, as opposed to one registered directly in MLflow. `source` is "mlflow"
 * for both, so the signal is `internalId`: the id of kMLOps's own record, which only experiments launched
 * through kMLOps have (checked against real responses; a failed MLflow-only experiment has it null).
 * The configuration and the dataset are kept as signals for older records.
 */
export const hasKmlopsTraining = (experiment: Experiment | undefined, hasKeptLogs: boolean): boolean =>
  experiment !== undefined && (Boolean(experiment.internalId) || Boolean(experiment.config) || Boolean(experiment.csvFilename) || isExperimentTrainingActive(experiment.status) || hasKeptLogs);

/** Tab a model opens on: its versions when it has any, otherwise the training that will produce the first one. */
export const defaultModelTab = (runs: Run[]): 'version' | 'training' => (runs.length > 0 ? 'version' : 'training');

/**
 * Tab to show: the active one, or the first available one in tab order when the active one is unavailable
 * (e.g. Version before the first training finishes). Falls back to the active tab if none is available.
 */
export function pickShownTab<T extends string>(active: T, order: readonly T[], unavailable: Partial<Record<T, string>>): T {
  if (!unavailable[active]) {
    return active;
  }
  return order.find((tab) => !unavailable[tab]) ?? active;
}

const TRAINING_STATUS_LABELS: Record<TrainingStatus, { label: string; tone: ModelStage['tone'] }> = {
  queued: { label: 'Queued', tone: 'info' },
  launching_job: { label: 'Starting', tone: 'info' },
  training: { label: 'Training', tone: 'info' },
  completed: { label: 'Completed', tone: 'success' },
  failed: { label: 'Failed', tone: 'error' },
  cancelled: { label: 'Cancelled', tone: 'warning' },
};

/** A training status of the logs endpoint in plain words, with the tone of its badge. */
export const trainingStatusBadge = (status: TrainingStatus): { label: string; tone: ModelStage['tone'] } =>
  TRAINING_STATUS_LABELS[status] ?? { label: status, tone: 'warning' };

/** kMLOps's reason when the pod is gone (Job TTL); the logs shown then are the last ones received. */
const POD_GONE_REASON = /no longer exists/i;

/**
 * Note above the last logs received once the training is over: kMLOps's reason when it gives one, and
 * otherwise whether the pod is gone (no pod in the last response, or the reason says so) or still exists.
 */
export const staleLogsNote = (reason: string | null, podGone = false): string => {
  if (reason !== null && !POD_GONE_REASON.test(reason)) {
    return reason;
  }
  return podGone || reason !== null
    ? 'Training finished. These are the last logs received; the pod no longer exists.'
    : 'Training finished. These are the last logs received.';
};

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/**
 * Stage of a model. `deployments` and `operations` must already be those of the model (see
 * {@link ownedByModel}); `runs` come newest first.
 */
export function modelStage(experiment: Experiment | undefined, runs: Run[], deployments: DeployedModel[], operations: DeployingOp[]): ModelStage {
  const latestRun = runs[0];
  const finishedRuns = runs.filter((run) => runStatus(run) === FINISHED_RUN_STATE);
  // kMLOps resolves the status of every experiment, whether it started locally or only exists in MLflow
  const kmlopsStatus = experiment?.status;
  const statusReason = experiment?.statusReason?.trim() || undefined;

  if (kmlopsStatus && KMLOPS_QUEUED_STATES.includes(kmlopsStatus)) {
    return {
      id: 'queued',
      label: 'Queued',
      description: 'Training is about to start: kMLOps is uploading the data and starting the job. The first version will appear here when it finishes.',
      tone: 'info',
      steps: ['current', 'pending', 'pending', 'pending'],
    };
  }
  if (kmlopsStatus === 'training' || (latestRun && RUNNING_RUN_STATES.includes(runStatus(latestRun)))) {
    return {
      id: 'training',
      label: 'Training',
      description: 'Training in progress. The new version will appear here when it finishes.',
      tone: 'info',
      steps: ['current', 'pending', 'pending', 'pending'],
    };
  }

  const kmlopsFailed = kmlopsStatus === 'failed';
  const latestFailed = kmlopsFailed || (latestRun !== undefined && FAILED_RUN_STATES.includes(runStatus(latestRun)));
  const hasFinishedVersion = finishedRuns.length > 0;
  // A failed training does not take the earlier versions away: say it, but let the model carry on
  const failedNote =
    latestFailed && hasFinishedVersion
      ? `The latest training failed${statusReason ? `: ${statusReason}` : ''}. The earlier versions can still be used.`
      : undefined;
  // The cleanup of a cancellation that failed keeps the training as "cancelled" until kMLOps retries it
  const cancelledNote =
    kmlopsStatus === 'cancelled' ? 'A cancelled training is still being cleaned up. kMLOps retries the cleanup automatically.' : undefined;
  const note = [cancelledNote, failedNote].filter(Boolean).join(' ') || undefined;
  const runningOperation = operations.find(isOperationInProgress);

  if (runningOperation) {
    return {
      id: 'deploying',
      label: 'Deploying',
      description: `${runningOperation.deployedName}: ${operationStep(runningOperation.status).toLowerCase()}.`,
      tone: 'info',
      steps: ['done', 'done', 'current', 'pending'],
      note,
    };
  }
  if (deployments.length > 0) {
    return {
      id: 'inService',
      label: 'In service',
      description: `${plural(deployments.length, 'deployment')} serving predictions. Inference pipelines can use ${deployments.length === 1 ? 'it' : 'them'}.`,
      tone: 'success',
      steps: ['done', 'done', 'done', 'done'],
      note,
    };
  }
  // Operations come newest first: only the latest attempt says whether deploying failed
  if (operations[0] && isDeployFailed(operations[0])) {
    return {
      id: 'deploymentFailed',
      label: 'Deployment failed',
      description: operations[0].error
        ? `The last deployment failed: ${summarizeDeployError(operations[0].error)}`
        : 'The last deployment failed. Try to deploy again.',
      tone: 'error',
      steps: ['done', 'done', 'failed', 'pending'],
      note,
    };
  }
  if (latestFailed && !hasFinishedVersion) {
    return {
      id: 'trainingFailed',
      label: 'Training failed',
      description: statusReason
        ? `The training failed: ${statusReason}`
        : 'The training did not finish. Check the data and the settings, and train the model again.',
      tone: 'error',
      steps: ['failed', 'pending', 'pending', 'pending'],
      note: cancelledNote,
    };
  }
  if (hasFinishedVersion) {
    return {
      id: 'readyToDeploy',
      label: 'Ready to deploy',
      description: `${plural(finishedRuns.length, 'trained version')}. Deploy one to use the model in inference pipelines.`,
      tone: 'warning',
      steps: ['done', 'done', 'current', 'pending'],
      note,
    };
  }
  if (kmlopsStatus && !KMLOPS_KNOWN_STATES.includes(kmlopsStatus)) {
    return {
      id: 'unknown',
      label: 'Unknown',
      description: `kMLOps reports the status "${kmlopsStatus}", which this view does not know, and there is no trained version yet.`,
      tone: 'warning',
      steps: ['pending', 'pending', 'pending', 'pending'],
    };
  }
  return {
    id: 'noVersions',
    label: 'No versions',
    description: 'Nothing has been trained yet. Train the model to create its first version.',
    tone: 'warning',
    steps: ['pending', 'pending', 'pending', 'pending'],
    note: cancelledNote,
  };
}

/** Version number of a run: runs come newest first, and the oldest one is version 1. */
export const versionNumber = (runs: Run[], runId: string | undefined): number | undefined => {
  const index = runs.findIndex((run) => run.id === runId);
  return index < 0 ? undefined : runs.length - index;
};
