import React from 'react';
import { useStyles2 } from '@grafana/ui';
import { mlService } from 'services/mlServices';
import { LogsPanel, type LogsSnapshot } from './LogsPanel';
import type { MachineLearningListScene, MachineLearningListSceneState } from './MachineLearningListScene';
import { isExperimentTrainingActive, isTrainingActive, staleLogsNote, trainingStatusBadge } from './modelLifecycle';
import { getModelViewStyles } from './modelView.styles';

const TAIL_LINES = 500;

interface TrainingLogsPanelProps {
  scene: MachineLearningListScene;
  experimentName: string;
  /** kMLOps status of the experiment; a change to an active one (a new training) restarts the polling. */
  experimentStatus?: string;
  /** Changes on every reload of the model (e.g. the experiment object); retries the logs after a 404. */
  reloadToken?: unknown;
}

/**
 * Live log of the training of a model, as a collapsible section like the Ludwig configuration. kMLOps returns
 * the last lines each time, so every response replaces the previous one. Responses are stored in the scene,
 * not here: kMLOps removes the training pod a minute after it ends, and the last logs received must survive
 * this panel being unmounted (tab or branch changes). Render it with `key={experimentName}`: the polling
 * state belongs to one experiment and is reset by remounting.
 */
export const TrainingLogsPanel = ({ scene, experimentName, experimentStatus, reloadToken }: TrainingLogsPanelProps) => {
  const styles = useStyles2(getModelViewStyles);
  const kept = (scene.useState() as unknown as MachineLearningListSceneState).trainingLogs[experimentName];
  const lastLogs = kept?.logs ?? '';
  const experimentActive = isExperimentTrainingActive(experimentStatus);
  const active = kept ? isTrainingActive(kept.status) : experimentActive;
  // Logs of a training that already ended were kept: asking again would only get "pod gone" or a 404
  const pollingEnabled = experimentActive || kept === undefined || isTrainingActive(kept.status);

  const fetchLogs = async (signal: AbortSignal): Promise<LogsSnapshot> => {
    const result = await mlService.getTrainingLogs(experimentName, TAIL_LINES, signal);
    if (!signal.aborted) {
      scene.keepTrainingLogs(experimentName, result);
    }
    return { logs: result.logs, available: result.available, reason: result.reason, keepPolling: isTrainingActive(result.status) };
  };

  // The summary says how the training is doing without opening the section
  const summaryDetails = [kept ? trainingStatusBadge(kept.status).label : undefined, kept?.podPhase].filter(Boolean);
  // Once the training ended the text is the last received, whatever kMLOps said in its final response
  const showStaleNote = kept !== undefined && lastLogs !== '' && (!active || kept.reason !== null);

  return (
    <LogsPanel
      title={`Training logs${summaryDetails.length > 0 ? ` · ${summaryDetails.join(' · ')}` : ''}`}
      meta={kept?.podName}
      notice={showStaleNote && kept ? <p className={styles.cardHint}>{staleLogsNote(kept.reason, kept.podGone)}</p> : undefined}
      initialLogs={lastLogs}
      placeholder={kept?.reason ?? 'Waiting for the first log lines…'}
      fetchLogs={fetchLogs}
      active={active}
      pollingEnabled={pollingEnabled}
      // An old model whose pod is gone has nothing to show, but it is still asked once in case it has
      hidden={!active && !lastLogs}
      reloadToken={reloadToken}
      errorFallback="Could not load the training logs."
    />
  );
};
