import React, { useState } from 'react';
import { cx } from '@emotion/css';
import { Badge, Button, Combobox, ComboboxOption, ConfirmModal, Icon, RefreshPicker, Tooltip, useStyles2 } from '@grafana/ui';
import type { Run } from 'services/mlServices';
import { AUTO_REFRESH_INTERVALS, MachineLearningListScene, MachineLearningListSceneState } from './MachineLearningListScene';
import { isExperimentTrainingActive, LIFECYCLE_STEPS, LifecycleStepState, ModelStage, versionNumber } from './modelLifecycle';
import { formatRunDuration } from './ludwigRun';
import { getModelViewStyles, toneColor } from './modelView.styles';
import { getStyles as getListSplitStyles } from 'pages/listsplitview/listSplit.styles';
import { getOpenTwinsPermissions } from 'utils/utils.permissions';

const formatTime = (ts?: number | null) => (ts ? new Date(ts).toLocaleString() : undefined);

const RUN_STATUS_LABELS: Record<string, string> = {
  FINISHED: 'trained',
  RUNNING: 'training',
  SCHEDULED: 'waiting to train',
  FAILED: 'training failed',
  KILLED: 'training stopped',
};

/** Selector of the version shown and deployed. */
const VersionSelector = ({ runs, selectedRunId, onSelect }: { runs: Run[]; selectedRunId?: string; onSelect: (runId: string) => void }) => {
  const styles = useStyles2(getModelViewStyles);
  const options: Array<ComboboxOption<string>> = runs.map((run, index) => ({
    value: run.id,
    label: `Version ${runs.length - index}${index === 0 ? ' (latest)' : ''}`,
    description: `${formatTime(run.startTime) ?? 'not started'} · ${RUN_STATUS_LABELS[run.status.toUpperCase()] ?? run.status.toLowerCase()}`,
  }));
  return (
    <div className={styles.versionSelect}>
      <Combobox options={options} value={selectedRunId ?? null} onChange={(option) => onSelect(option.value)} />
    </div>
  );
};

const STEP_CLASS: Record<LifecycleStepState, keyof ReturnType<typeof getModelViewStyles> | undefined> = {
  done: 'stepDone',
  current: 'stepCurrent',
  failed: 'stepFailed',
  pending: undefined,
};

/** Train → Version ready → Deploy → In service, with the state of each step. */
const LifecycleSteps = ({ stage }: { stage: ModelStage }) => {
  const styles = useStyles2(getModelViewStyles);
  return (
    <div className={styles.steps} aria-label={`Workflow: ${stage.label}`}>
      {LIFECYCLE_STEPS.map((label, index) => {
        const state = stage.steps[index];
        const stepClass = STEP_CLASS[state];
        return (
          <React.Fragment key={label}>
            {index > 0 && <span className={cx(styles.stepLine, stage.steps[index - 1] === 'done' && styles.stepLineDone)} />}
            <span className={cx(styles.step, stepClass && styles[stepClass])}>
              <span className={styles.stepDot}>
                {state === 'done' && <Icon name="check" size="xs" />}
                {state === 'failed' && <Icon name="times" size="xs" />}
              </span>
              {label}
            </span>
          </React.Fragment>
        );
      })}
    </div>
  );
};

/**
 * Summary of the selected model: its stage in the Machine Learning workflow and why, the version shown,
 * and the actions on the whole model.
 */
export const ModelOverview = ({ scene, stage }: { scene: MachineLearningListScene; stage?: ModelStage }) => {
  const styles = useStyles2(getModelViewStyles);
  // Same hint style as the other list/detail pages so the header heights match
  const listSplitStyles = useStyles2(getListSplitStyles);
  const state = scene.useState() as unknown as MachineLearningListSceneState;
  const { selected, runs, selectedRunId, deleting, loadingView, refreshing, autoRefreshInterval, experiment, cancelling } = state;
  const { canEdit } = getOpenTwinsPermissions();
  const [isDeleteOpen, setDeleteOpen] = useState(false);
  const [isCancelOpen, setCancelOpen] = useState(false);

  if (!selected || !stage) {
    return <p className={listSplitStyles.unselectedHint}>Select a model in the list, or train a new one with Add model.</p>;
  }
  const isTrainingActive = isExperimentTrainingActive(experiment?.status);
  const selectedRun = runs.find((run) => run.id === selectedRunId);
  const version = versionNumber(runs, selectedRunId);
  // kMLOps deletes the whole model on cancel when no version finished; the run being trained does not count
  const trainedVersionCount = runs.filter((run) => run.status.toUpperCase() === 'FINISHED').length;

  return (
    <div className={styles.overview}>
      <div className={styles.overviewTop}>
        <h3 className={styles.modelName}>{selected}</h3>
        <Badge text={stage.label} color={toneColor(stage.tone)} />
        <div className={styles.overviewActions}>
          {runs.length > 0 && <VersionSelector runs={runs} selectedRunId={selectedRunId} onSelect={scene.selectRun} />}
          <RefreshPicker
            text="Reload"
            tooltip="Reload the model now, or choose how often it reloads by itself"
            intervals={AUTO_REFRESH_INTERVALS}
            value={autoRefreshInterval}
            isLoading={refreshing || loadingView}
            onRefresh={scene.refreshSelected}
            onIntervalChanged={scene.setAutoRefreshInterval}
          />
          {canEdit && (
            <>
              {/* The span keeps the tooltip working while the button is disabled, to explain why */}
              <Tooltip content={isTrainingActive ? 'A training is in progress. Wait for it to finish or cancel it to train another version.' : 'New version'}>
                <span>
                  <Button variant="secondary" icon="plus" aria-label="New version" disabled={isTrainingActive} onClick={() => scene.navigateToNewVersion(selected)} />
                </span>
              </Tooltip>
              {isTrainingActive && (
                <Button variant="destructive" fill="outline" icon={cancelling ? 'spinner' : 'times'} disabled={cancelling} onClick={() => setCancelOpen(true)}>
                  {cancelling ? 'Cancelling…' : 'Cancel training'}
                </Button>
              )}
              <Button
                variant="destructive"
                fill="outline"
                icon={deleting ? 'spinner' : 'trash-alt'}
                tooltip="Delete model"
                aria-label="Delete model"
                disabled={deleting}
                onClick={() => setDeleteOpen(true)}
              />
            </>
          )}
        </div>
      </div>

      <LifecycleSteps stage={stage} />
      <p className={styles.stageDescription}>{stage.description}</p>
      {stage.note && <p className={styles.note}>{stage.note}</p>}

      {selectedRun && (
        <div className={styles.facts}>
          <span>Version {version}</span>
          <span>{RUN_STATUS_LABELS[selectedRun.status.toUpperCase()] ?? selectedRun.status.toLowerCase()}</span>
          {formatTime(selectedRun.startTime) && <span>Started {formatTime(selectedRun.startTime)}</span>}
          {formatRunDuration(selectedRun.startTime, selectedRun.endTime) && (
            <span>Took {formatRunDuration(selectedRun.startTime, selectedRun.endTime)}</span>
          )}
          {/* A run still training has no end time yet */}
          {!selectedRun.endTime && selectedRun.status.toUpperCase() === 'RUNNING' && <span>In progress</span>}
        </div>
      )}

      <ConfirmModal
        isOpen={isCancelOpen}
        title={`Cancel the training of ${selected}`}
        body={
          trainedVersionCount === 0
            ? 'This model has no trained versions yet, so cancelling deletes the whole model and its uploaded data.'
            : `The training in progress is stopped and removed. The existing ${trainedVersionCount} ${trainedVersionCount === 1 ? 'version is' : 'versions are'} kept.`
        }
        confirmText="Cancel training"
        dismissText="Keep training"
        onConfirm={() => {
          setCancelOpen(false);
          void scene.cancelTraining();
        }}
        onDismiss={() => setCancelOpen(false)}
      />

      <ConfirmModal
        isOpen={isDeleteOpen}
        title={`Delete ${selected}`}
        body="The model and all its versions are deleted. Its deployments are not removed: delete them first in Deployments."
        confirmText="Delete model"
        onConfirm={() => {
          setDeleteOpen(false);
          scene.delete();
        }}
        onDismiss={() => setDeleteOpen(false)}
      />
    </div>
  );
};
