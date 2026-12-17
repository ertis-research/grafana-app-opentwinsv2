import React, { useEffect, useState } from 'react';
import { cx } from '@emotion/css';
import { Alert, Badge, Button, ConfirmModal, Field, Icon, IconButton, Input, LoadingPlaceholder, Modal, useStyles2 } from '@grafana/ui';
import {
  BENTLOY_SERVICE_PREFIX,
  bentloyDeploymentLabel,
  bentloyService,
  validateDeployName,
  type BuildLogs,
  type DeployError as DeployFailure,
  type DeployedModel,
  type DeployingOp,
} from 'services/bentloyService';
import { describeApiError } from 'services/baseClient';
import type { MachineLearningListScene, MachineLearningListSceneState } from './MachineLearningListScene';
import {
  DEPLOY_STEPS,
  FAILED_OPERATION_STATES,
  isOperationDeleting,
  isOperationInProgress,
  isOperationPending,
  operationColor,
  operationStep,
  summarizeDeployError,
  versionNumber,
} from './modelLifecycle';
import { LogsPanel, type LogsSnapshot } from './LogsPanel';
import { getModelViewStyles } from './modelView.styles';
import { UseInPipelineButton } from './TryItTab';
import { getOpenTwinsPermissions } from 'utils/utils.permissions';

const formatTime = (iso?: string) => (iso ? new Date(iso).toLocaleString() : '');

/**
 * Why an operation failed, and its full log on demand. Bentloy reports a short reason in `error`; the log
 * (e.g. that of the image build) is fetched only when asked for, since it is long.
 */
const DeployError = ({ operation }: { operation: DeployingOp }) => {
  const styles = useStyles2(getModelViewStyles);
  const [isLogOpen, setLogOpen] = useState(false);
  const hasLog = FAILED_OPERATION_STATES.includes(operation.status.toLowerCase());

  // An empty wrapper would still be a flex item of the card and add a gap of blank space below the build logs
  if (!operation.error && !hasLog) {
    return null;
  }

  return (
    <div className={styles.deployError}>
      {/* Older gateways sent the whole log as the error: still show only its reason */}
      {operation.error && <span className={styles.note}>{summarizeDeployError(operation.error)}</span>}
      {hasLog && (
        <>
          <Button variant="secondary" fill="text" size="sm" icon={isLogOpen ? 'angle-up' : 'angle-down'} onClick={() => setLogOpen(!isLogOpen)}>
            {isLogOpen ? 'Hide full log' : 'Show full log'}
          </Button>
          {isLogOpen && <OperationLog operationId={operation.id} />}
        </>
      )}
    </div>
  );
};

/** Loads, when mounted, the log of one Bentloy operation and shows it with its loading and error states. */
const OperationLog = ({ operationId }: { operationId: string }) => {
  const styles = useStyles2(getModelViewStyles);
  const [log, setLog] = useState<{ loading: boolean; text?: string | null; error?: string }>({ loading: true });

  useEffect(() => {
    let cancelled = false;
    bentloyService
      .getOperationLog(operationId)
      .then((text) => !cancelled && setLog({ loading: false, text }))
      .catch((err) => !cancelled && setLog({ loading: false, error: describeApiError(err, 'Could not load the log.') }));
    return () => {
      cancelled = true;
    };
  }, [operationId]);

  if (log.loading) {
    return <LoadingPlaceholder text="Loading the log..." />;
  }
  if (log.error) {
    return <span className={styles.note}>{log.error}</span>;
  }
  return <pre className={styles.log}>{log.text || 'Bentloy has no log for this operation.'}</pre>;
};

/** The DeploySteps label that each step reported by the build logs belongs to. */
const BUILD_STEP_LABELS: Record<string, (typeof DEPLOY_STEPS)[number] | 'failed'> = {
  queued: 'queued',
  create_job: 'building',
  kaniko_push: 'pushing',
  apply_resources: 'deploying',
  rollout: 'deploying',
  completed: 'ready',
  failed: 'failed',
};

/** Human label of a build step, so the logs title matches DeploySteps; unknown steps are shown as received. */
const buildStepLabel = (step: string): string => BUILD_STEP_LABELS[step.toLowerCase()] ?? step;

/**
 * Steps of a Bentloy deployment, with the current one highlighted. Not shown for failed operations:
 * Bentloy does not say at which step they failed, so only their error is shown.
 */
const DeploySteps = ({ operation }: { operation: DeployingOp }) => {
  const styles = useStyles2(getModelViewStyles);
  const status = operation.status.toLowerCase();
  const currentIndex = DEPLOY_STEPS.indexOf(status as (typeof DEPLOY_STEPS)[number]);
  if (currentIndex < 0) {
    return null;
  }
  return (
    <div className={styles.steps}>
      {DEPLOY_STEPS.map((step, index) => {
        const done = currentIndex > index || status === 'ready';
        const current = currentIndex === index && status !== 'ready';
        return (
          <React.Fragment key={step}>
            {index > 0 && <span className={cx(styles.stepLine, done && styles.stepLineDone)} />}
            <span className={cx(styles.step, done && styles.stepDone, current && styles.stepCurrent)}>
              <span className={styles.stepDot}>{done && <Icon name="check" size="xs" />}</span>
              {step}
            </span>
          </React.Fragment>
        );
      })}
    </div>
  );
};

/**
 * Live log of the image build and rollout of an operation in progress. It is polled only while the operation
 * moves forward: the build pod is deleted soon after it ends, so a finished operation has nothing more to show.
 */
const BuildLogsPanel = ({ operation }: { operation: DeployingOp }) => {
  const [meta, setMeta] = useState<Pick<BuildLogs, 'step' | 'podPhase' | 'podName'>>();
  const operationId = operation.id;

  const fetchLogs = async (signal: AbortSignal): Promise<LogsSnapshot> => {
    const result = await bentloyService.getBuildLogs(operationId, { tailLines: 500 }, signal);
    if (!signal.aborted) {
      setMeta({ step: result.step, podPhase: result.podPhase, podName: result.podName });
    }
    return { logs: result.logs, available: result.available, reason: result.reason };
  };

  const titleDetails = [buildStepLabel(meta?.step ?? operation.status), meta?.podPhase].filter(Boolean);
  return (
    <LogsPanel
      title={`Build logs · ${titleDetails.join(' · ')}`}
      meta={meta?.podName}
      fetchLogs={fetchLogs}
      active={isOperationInProgress(operation)}
      // The build pod may not exist yet (404); ask again when the operation advances
      reloadToken={operation.updatedAt}
      errorFallback="Could not load the build logs."
    />
  );
};

/**
 * Deployments of the model: deploy the selected version, follow the deployments in progress, and use or
 * delete the active ones.
 */
export const DeploymentsTab = ({ scene, deployments, operations }: { scene: MachineLearningListScene; deployments: DeployedModel[]; operations: DeployingOp[] }) => {
  const styles = useStyles2(getModelViewStyles);
  // Viewers see the deployments and can try them, but cannot deploy or delete anything
  const { canEdit } = getOpenTwinsPermissions();
  const state = scene.useState() as unknown as MachineLearningListSceneState;
  const { selected, runs, selectedRunId, deploymentsError, deploying, isOperationsOpen } = state;
  const [deployName, setDeployName] = useState('');
  const [deploymentToDelete, setDeploymentToDelete] = useState<string>();
  // Last deploy that Bentloy refused in a way the user can act on, with what is needed to repeat it
  const [deployProblem, setDeployProblem] = useState<{ outcome: DeployFailure; name: string; overwrite: boolean }>();
  // Whether the in-progress modal shows the log of the operation that blocks the name
  const [isViewingBlockingOperation, setViewingBlockingOperation] = useState(false);
  const pendingDeletion = deployments.find((deployment) => deployment.id === deploymentToDelete);
  // Friendly name and version for the text; the raw id only when the deployment is no longer in the list
  const deploymentToDeleteLabel = pendingDeletion
    ? `${bentloyDeploymentLabel(pendingDeletion)}${pendingDeletion.runId ? ` (version ${versionNumber(runs, pendingDeletion.runId)})` : ''}`
    : deploymentToDelete;
  const version = versionNumber(runs, selectedRunId);
  const selectedRun = runs.find((run) => run.id === selectedRunId);
  const canDeploy = selectedRun?.status.toUpperCase() === 'FINISHED';
  // Raw text is only checked once typed; the same rule guards the submit button
  const nameError = deployName !== '' ? validateDeployName(deployName) : undefined;
  const nameIsValid = deployName !== '' && validateDeployName(deployName) === undefined;
  // Deleting operations are listed with the ones in progress: they change by themselves until they disappear
  const inProgress = operations.filter(isOperationPending);
  const failedOperations = operations.filter((operation) => FAILED_OPERATION_STATES.includes(operation.status.toLowerCase()));

  const submitDeploy = async (overwrite: boolean) => {
    const name = deployName.trim();
    setDeployProblem(undefined);
    setViewingBlockingOperation(false);
    const outcome = await scene.deployModel(name, { overwrite });
    if (outcome.kind === 'deployed') {
      setDeployName('');
    } else if (outcome.kind !== 'other') {
      // 'other' failures were already notified by the scene
      setDeployProblem({ outcome, name, overwrite });
    }
  };

  const deploy = (e: React.FormEvent) => {
    e.preventDefault();
    if (nameIsValid) {
      void submitDeploy(false);
    }
  };

  const problem = deployProblem?.outcome;
  // The server may reject a name the client check let through: show its limit in the same field error
  const fieldError = nameError ?? (problem?.kind === 'invalidName'
    ? problem.maxLength !== undefined
      ? `Use a name with letters or digits, up to ${problem.maxLength} characters.`
      : problem.detail
    : undefined);

  return (
    <>
      {deploymentsError && <div className={styles.emptyState}>The deployments are unavailable: {deploymentsError}</div>}

      {canEdit && (
      <section className={styles.card}>
        <h4 className={styles.cardTitle}>Deploy version {version ?? '–'}</h4>
        <p className={styles.cardHint}>
          {canDeploy
            ? `Builds an image of version ${version} of ${selected} and starts a service that answers predictions. A model can have several deployments, for instance of different versions. Choose the version at the top.`
            : 'Only a trained version can be deployed. Choose one at the top, or wait until the training finishes.'}
        </p>
        <form onSubmit={deploy} className={styles.row}>
          <Field
            noMargin
            className={styles.grow}
            label="Deployment name"
            description={
              deployName.trim() !== ''
                ? `The service will be named ${BENTLOY_SERVICE_PREFIX}${deployName.trim()}.`
                : `Bentloy adds the prefix ${BENTLOY_SERVICE_PREFIX} to this name.`
            }
            invalid={fieldError !== undefined}
            error={fieldError}
          >
            <Input
              value={deployName}
              placeholder="e.g. pump-overheating-v2"
              onChange={(e) => {
                setDeployName(e.currentTarget.value);
                setDeployProblem(undefined);
              }}
            />
          </Field>
          <Button type="submit" icon={deploying ? 'spinner' : 'rocket'} disabled={!canDeploy || !nameIsValid || deploying} style={{ alignSelf: 'flex-end' }}>
            Deploy version {version ?? ''}
          </Button>
        </form>
        {deployProblem && problem?.kind === 'unavailable' && (
          <Alert
            severity="error"
            title="Could not check the name"
            buttonContent="Retry"
            onRemove={() => void submitDeploy(deployProblem.overwrite)}
          >
            The gateway could not reach Kubernetes to check whether this name is in use. Nothing was deployed. Try again later.
          </Alert>
        )}
      </section>
      )}

      {(inProgress.length > 0 || failedOperations.length > 0) && (
        <section className={styles.card}>
          <h4 className={styles.cardTitle}>{failedOperations.length === 0 ? 'In progress' : inProgress.length === 0 ? 'Failed' : 'In progress and failed'}</h4>
          {[...inProgress, ...failedOperations].map((operation) => (
            <div key={operation.id} className={styles.card}>
              <div className={styles.cardHeader}>
                <span className={styles.mono}>{operation.deployedName}</span>
                {operation.runId && <Badge color="blue" text={`Version ${versionNumber(runs, operation.runId)}`} />}
                <span className={styles.muted}>{operationStep(operation.status)}</span>
                <span className={cx(styles.muted)} style={{ marginLeft: 'auto' }}>
                  {formatTime(operation.updatedAt)}
                </span>
              </div>
              <DeploySteps operation={operation} />
              {isOperationInProgress(operation) && <BuildLogsPanel operation={operation} />}
              <DeployError operation={operation} />
            </div>
          ))}
        </section>
      )}

      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <h4 className={styles.cardTitle}>Active deployments</h4>
          <Button variant="secondary" fill="text" size="sm" icon="list-ul" style={{ marginLeft: 'auto' }} onClick={scene.openOperations}>
            See all operations
          </Button>
        </div>
        {deployments.length === 0 && (
          <div className={styles.emptyState}>
            No version of this model is deployed. Deployments made before Bentloy recorded their model are only listed in all operations.
          </div>
        )}
        {deployments.map((deployment) => (
          <div key={deployment.id} className={styles.card}>
            <div className={styles.cardHeader}>
              <span className={styles.mono} title={deployment.id}>{bentloyDeploymentLabel(deployment)}</span>
              {deployment.runId && <Badge color="green" text={`Version ${versionNumber(runs, deployment.runId)}`} />}
              {/* The raw service name is shown when the name and version alone would not tell the rows apart */}
              {deployments.some((other) => other.id !== deployment.id && bentloyDeploymentLabel(other) === bentloyDeploymentLabel(deployment) && other.runId === deployment.runId) && (
                <span className={cx(styles.muted, styles.mono)}>{deployment.id}</span>
              )}
              <div className={styles.row} style={{ marginLeft: 'auto' }}>
                <Button size="sm" icon="play" onClick={() => scene.tryDeployment(deployment.id)}>
                  Try it
                </Button>
                <UseInPipelineButton size="sm" deployment={deployment}>Use in pipeline</UseInPipelineButton>
                {canEdit && (
                  <IconButton name="trash-alt" aria-label={`Delete ${deployment.id}`} tooltip="Delete deployment" onClick={() => setDeploymentToDelete(deployment.id)} />
                )}
              </div>
            </div>
          </div>
        ))}
      </section>

      <ConfirmModal
        isOpen={deploymentToDelete !== undefined}
        title="Delete deployment"
        body={`${deploymentToDeleteLabel} stops serving predictions, and inference pipelines that use it will fail.`}
        confirmText="Delete deployment"
        onConfirm={() => {
          const id = deploymentToDelete;
          setDeploymentToDelete(undefined);
          if (id) {
            scene.deleteDeployment(id);
          }
        }}
        onDismiss={() => setDeploymentToDelete(undefined)}
      />

      {deployProblem && problem?.kind === 'nameInUse' && (
        <ConfirmModal
          isOpen
          title="Name already in use"
          body={
            <>
              <p>{describeNameInUse(deployProblem.name, problem)}</p>
              <p>Overwriting replaces that model. Dashboards and automations that call it will start getting predictions from the new one.</p>
            </>
          }
          confirmText="Overwrite"
          dismissText="Choose another name"
          confirmButtonVariant="destructive"
          onConfirm={() => void submitDeploy(true)}
          onDismiss={() => setDeployProblem(undefined)}
        />
      )}

      {deployProblem && problem?.kind === 'inProgress' && (
        <Modal
          title="Deployment in progress"
          isOpen
          onDismiss={() => {
            setDeployProblem(undefined);
            setViewingBlockingOperation(false);
          }}
        >
          <p>
            {problem.resourceName} is still being deployed or deleted (operation {problem.operationId}, status &quot;{problem.status}&quot;). Wait until it
            finishes before deploying again under this name.
          </p>
          {isViewingBlockingOperation && <OperationLog operationId={problem.operationId} />}
          <Modal.ButtonRow>
            <Button variant="secondary" fill="outline" disabled={isViewingBlockingOperation} onClick={() => setViewingBlockingOperation(true)}>
              View operation
            </Button>
            <Button
              onClick={() => {
                setDeployProblem(undefined);
                setViewingBlockingOperation(false);
              }}
            >
              Close
            </Button>
          </Modal.ButtonRow>
        </Modal>
      )}

      {isOperationsOpen && <OperationsModal scene={scene} />}
    </>
  );
};

/** Sentence telling which existing deployment would be replaced by `deployName`. */
function describeNameInUse(deployName: string, conflict: Extract<DeployFailure, { kind: 'nameInUse' }>): string {
  const target = `"${deployName}" would be deployed as ${conflict.resourceName}`;
  if (!conflict.runId) {
    return `${target}, which is already used by an existing deployment.`;
  }
  const experiment = conflict.experimentName ? ` (experiment "${conflict.experimentName}")` : '';
  return `${target}, which is already running run ${conflict.runId}${experiment}.`;
}

/** Every Bentloy operation, of all models, to follow or clean them up. */
const OperationsModal = ({ scene }: { scene: MachineLearningListScene }) => {
  const styles = useStyles2(getModelViewStyles);
  const { allOperations: operations, allDeployments: models } = scene.useState() as unknown as MachineLearningListSceneState;
  // Without the model they serve, these deployments are not shown in any model: only here
  const unassigned = models.filter((model) => !model.experimentName && !model.runId).length;
  const hasDeletingOperation = operations.some(isOperationDeleting);
  const { canEdit } = getOpenTwinsPermissions();

  // The deletion is asynchronous: keep reloading until the operations disappear or fail
  useEffect(() => {
    if (!hasDeletingOperation) {
      return;
    }
    const interval = setInterval(() => void scene.loadAndUpdateOperations(), 3000);
    return () => clearInterval(interval);
  }, [hasDeletingOperation, scene]);

  return (
    <Modal title="All deploy operations" isOpen onDismiss={scene.closeOperations}>
      <div className={styles.row} style={{ marginBottom: 16 }}>
        <span className={styles.muted}>
          {models.length} deployed {models.length === 1 ? 'model' : 'models'} in Bentloy
          {unassigned > 0 && `, ${unassigned} of them made before Bentloy recorded their model`}. Operations are kept until Bentloy restarts.
        </span>
        <Button variant="secondary" size="sm" icon="sync" style={{ marginLeft: 'auto' }} onClick={scene.loadAndUpdateOperations}>
          Reload
        </Button>
      </div>
      {operations.length === 0 && <div className={styles.emptyState}>There are no deploy operations.</div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {operations.map((operation) => (
          <div key={operation.id} className={styles.card}>
            <div className={styles.cardHeader}>
              <span className={styles.mono}>{operation.deployedName}</span>
              <span className={styles.muted}>{operation.modelName}</span>
              <Badge
                text={operationStep(operation.status)}
                color={operationColor(operation.status)}
              />
              {canEdit && (
                <IconButton
                  style={{ marginLeft: 'auto' }}
                  name="trash-alt"
                  aria-label={`Delete operation ${operation.deployedName}`}
                  tooltip="Removes the operation from the history. It only removes the model if this operation created it and it was not replaced. To remove a deployed model, use Delete deployment."
                  disabled={isOperationDeleting(operation)}
                  onClick={() => scene.deleteOperation(operation.id)}
                />
              )}
            </div>
            <span className={cx(styles.muted, styles.mono)}>{operation.imageRef}</span>
            <span className={styles.muted}>Updated {formatTime(operation.updatedAt)}</span>
            <DeployError operation={operation} />
          </div>
        ))}
      </div>
      <Modal.ButtonRow>
        <Button variant="secondary" fill="outline" onClick={scene.closeOperations}>
          Close
        </Button>
      </Modal.ButtonRow>
    </Modal>
  );
};
