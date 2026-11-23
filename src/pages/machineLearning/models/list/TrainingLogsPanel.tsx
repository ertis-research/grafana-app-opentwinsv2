import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cx } from '@emotion/css';
import { ClipboardButton, useStyles2 } from '@grafana/ui';
import { getFormLayoutStyles } from 'components/forms/formLayout.styles';
import { describeApiError } from 'services/baseClient';
import { mlService } from 'services/mlServices';
import type { MachineLearningListScene, MachineLearningListSceneState } from './MachineLearningListScene';
import { isExperimentTrainingActive, isTrainingActive, staleLogsNote, trainingStatusBadge } from './modelLifecycle';
import { getModelViewStyles } from './modelView.styles';

const POLL_INTERVAL_MS = 3000;
const TAIL_LINES = 500;
/** How far from the bottom (px) the log can be scrolled and still follow new lines. */
const STICK_TO_BOTTOM_TOLERANCE_PX = 24;

interface TrainingLogsPanelProps {
  scene: MachineLearningListScene;
  experimentName: string;
  /** dflow status of the experiment; a change to an active one (a new training) restarts the polling. */
  experimentStatus?: string;
  /** Changes on every reload of the model (e.g. the experiment object); retries the logs after a 404. */
  reloadToken?: unknown;
}

const isNotFound = (err: unknown) => (err as { status?: number } | undefined)?.status === 404;

/**
 * Live log of the training of a model, as a collapsible section like the Ludwig configuration. dflow returns
 * the last lines each time, so every response replaces the previous one. Responses are stored in the scene,
 * not here: dflow removes the training pod a minute after it ends, and the last logs received must survive
 * this panel being unmounted (tab or branch changes). Render it with `key={experimentName}`: the polling
 * state belongs to one experiment and is reset by remounting.
 */
export const TrainingLogsPanel = ({ scene, experimentName, experimentStatus, reloadToken }: TrainingLogsPanelProps) => {
  const styles = useStyles2(getModelViewStyles);
  const documentStyles = useStyles2(getFormLayoutStyles);
  const kept = (scene.useState() as unknown as MachineLearningListSceneState).trainingLogs[experimentName];
  const lastLogs = kept?.logs ?? '';
  const [error, setError] = useState<string | undefined>();
  const [stoppedOnNotFound, setStoppedOnNotFound] = useState(false);
  const logRef = useRef<HTMLPreElement>(null);
  const stuckToBottom = useRef(true);
  const lastStatus = useRef<string | undefined>(kept?.status);
  // Read by the polling effect without being one of its dependencies: a new response must not restart it
  const keptStatus = useRef<string | undefined>(kept?.status);
  const keptStatusValue = kept?.status;
  useEffect(() => {
    keptStatus.current = keptStatusValue;
  }, [keptStatusValue]);

  const experimentActive = isExperimentTrainingActive(experimentStatus);
  // After a 404 the logs are only asked again when the model is reloaded (a new reloadToken)
  const retryToken = stoppedOnNotFound ? reloadToken : undefined;

  useEffect(() => {
    // Logs of a training that already ended were kept: asking again would only get "pod gone" or a 404
    if (!experimentActive && keptStatus.current !== undefined && !isTrainingActive(keptStatus.current)) {
      return;
    }
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    // Chained timeouts rather than an interval: a slow response never overlaps the next request
    const poll = async () => {
      let keepPolling: boolean;
      try {
        const result = await mlService.getTrainingLogs(experimentName, TAIL_LINES, controller.signal);
        if (controller.signal.aborted) {
          return;
        }
        lastStatus.current = result.status;
        scene.keepTrainingLogs(experimentName, result);
        setError(undefined);
        setStoppedOnNotFound(false);
        keepPolling = isTrainingActive(result.status);
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }
        setError(describeApiError(err, 'Could not load the training logs.'));
        if (isNotFound(err)) {
          // Polling a missing resource will not fix it: the next reload of the model tries again
          setStoppedOnNotFound(true);
          return;
        }
        keepPolling = lastStatus.current !== undefined ? isTrainingActive(lastStatus.current) : experimentActive;
      }
      if (keepPolling) {
        timer = setTimeout(poll, POLL_INTERVAL_MS);
      }
    };

    poll();
    return () => {
      controller.abort();
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    };
  }, [scene, experimentName, experimentActive, retryToken]);

  const scrollToBottomIfFollowing = useCallback(() => {
    const element = logRef.current;
    if (element && stuckToBottom.current) {
      element.scrollTop = element.scrollHeight;
    }
  }, []);

  useLayoutEffect(scrollToBottomIfFollowing, [lastLogs, scrollToBottomIfFollowing]);

  const handleScroll = useCallback(() => {
    const element = logRef.current;
    if (element) {
      stuckToBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight <= STICK_TO_BOTTOM_TOLERANCE_PX;
    }
  }, []);

  const active = kept ? isTrainingActive(kept.status) : experimentActive;
  // An old model whose pod is gone has nothing to show
  if (!active && !lastLogs) {
    return null;
  }

  // The summary says how the training is doing without opening the section
  const summaryDetails = [kept ? trainingStatusBadge(kept.status).label : undefined, kept?.podPhase].filter(Boolean);
  // Once the training ended the text is the last received, whatever dflow said in its final response
  const showStaleNote = kept !== undefined && lastLogs !== '' && (!active || kept.reason !== null);
  const placeholder = kept?.reason ?? 'Waiting for the first log lines…';

  return (
    // A closed <details> has no layout, so the log is scrolled to the end when it is opened
    <details className={documentStyles.documentDetails} onToggle={scrollToBottomIfFollowing}>
      <summary className={documentStyles.documentSummary}>
        Training logs{summaryDetails.length > 0 && ` · ${summaryDetails.join(' · ')}`}
      </summary>
      <div className={styles.logsContent}>
        <div className={styles.row}>
          {kept?.podName && <span className={cx(styles.muted, styles.mono)}>{kept.podName}</span>}
          <ClipboardButton getText={() => lastLogs} disabled={!lastLogs} variant="secondary" size="sm" icon="copy" style={{ marginLeft: 'auto' }}>
            Copy
          </ClipboardButton>
        </div>
        {showStaleNote && kept && <p className={styles.cardHint}>{staleLogsNote(kept.reason, kept.podGone)}</p>}
        {error && <p className={styles.errorLine}>{error}</p>}
        {lastLogs ? (
          <pre ref={logRef} className={styles.logsBody} onScroll={handleScroll}>
            {lastLogs}
          </pre>
        ) : (
          !error && <p className={styles.cardHint}>{placeholder}</p>
        )}
      </div>
    </details>
  );
};
