import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cx } from '@emotion/css';
import { ClipboardButton, useStyles2 } from '@grafana/ui';
import { getFormLayoutStyles } from 'components/forms/formLayout.styles';
import { describeApiError } from 'services/baseClient';
import { mlService, TrainingLogs } from 'services/mlServices';
import { isExperimentTrainingActive, isTrainingActive, staleLogsNote, trainingStatusBadge } from './modelLifecycle';
import { getModelViewStyles } from './modelView.styles';

const POLL_INTERVAL_MS = 3000;
const TAIL_LINES = 500;
/** How far from the bottom (px) the log can be scrolled and still follow new lines. */
const STICK_TO_BOTTOM_TOLERANCE_PX = 24;

interface TrainingLogsPanelProps {
  experimentName: string;
  /** dflow status of the experiment; a change to an active one (a new training) restarts the polling. */
  experimentStatus?: string;
  /** Changes on every reload of the model (e.g. the experiment object); retries the logs after a 404. */
  reloadToken?: unknown;
}

const isNotFound = (err: unknown) => (err as { status?: number } | undefined)?.status === 404;

/**
 * Live log of the training of a model, as a collapsible section like the Ludwig configuration. dflow returns
 * the last lines each time, so every response replaces the previous one. Once the training pod is gone (its
 * Job is removed a minute after it ends), the last logs received in this view stay on screen. Render it with
 * `key={experimentName}`: its state belongs to one experiment and is reset by remounting.
 */
export const TrainingLogsPanel = ({ experimentName, experimentStatus, reloadToken }: TrainingLogsPanelProps) => {
  const styles = useStyles2(getModelViewStyles);
  const documentStyles = useStyles2(getFormLayoutStyles);
  const [response, setResponse] = useState<TrainingLogs | undefined>();
  // Kept apart from the response: a later "unavailable" response has no text but the last one still helps
  const [lastLogs, setLastLogs] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [stoppedOnNotFound, setStoppedOnNotFound] = useState(false);
  const logRef = useRef<HTMLPreElement>(null);
  const stuckToBottom = useRef(true);
  const lastStatus = useRef<string | undefined>();

  const experimentActive = isExperimentTrainingActive(experimentStatus);
  // After a 404 the logs are only asked again when the model is reloaded (a new reloadToken)
  const retryToken = stoppedOnNotFound ? reloadToken : undefined;

  useEffect(() => {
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
        setResponse(result);
        setError(undefined);
        setStoppedOnNotFound(false);
        if (result.logs) {
          setLastLogs(result.logs);
        }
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
  }, [experimentName, experimentActive, retryToken]);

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

  const active = response ? isTrainingActive(response.status) : experimentActive;
  // An old model whose pod is gone has nothing to show
  if (!active && !lastLogs) {
    return null;
  }

  // The summary says how the training is doing without opening the section
  const summaryDetails = [response ? trainingStatusBadge(response.status).label : undefined, response?.podPhase].filter(Boolean);
  const showStaleNote = response !== undefined && !response.available && lastLogs !== '';
  const placeholder = response?.reason ?? 'Waiting for the first log lines…';

  return (
    // A closed <details> has no layout, so the log is scrolled to the end when it is opened
    <details className={documentStyles.documentDetails} onToggle={scrollToBottomIfFollowing}>
      <summary className={documentStyles.documentSummary}>
        Training logs{summaryDetails.length > 0 && ` · ${summaryDetails.join(' · ')}`}
      </summary>
      <div className={styles.logsContent}>
        <div className={styles.row}>
          {response?.podName && <span className={cx(styles.muted, styles.mono)}>{response.podName}</span>}
          <ClipboardButton getText={() => lastLogs} disabled={!lastLogs} variant="secondary" size="sm" icon="copy" style={{ marginLeft: 'auto' }}>
            Copy
          </ClipboardButton>
        </div>
        {showStaleNote && response && <p className={styles.cardHint}>{staleLogsNote(response.reason)}</p>}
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
