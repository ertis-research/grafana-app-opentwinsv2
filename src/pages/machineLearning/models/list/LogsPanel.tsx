import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cx } from '@emotion/css';
import { ClipboardButton, useStyles2 } from '@grafana/ui';
import { getFormLayoutStyles } from 'components/forms/formLayout.styles';
import { describeApiError, isNotFound } from 'services/baseClient';
import { getModelViewStyles } from './modelView.styles';

const POLL_INTERVAL_MS = 3000;
/** How far from the bottom (px) the log can be scrolled and still follow new lines. */
const STICK_TO_BOTTOM_TOLERANCE_PX = 24;

/**
 * Removes ANSI escape sequences. Tools such as Kaniko colour their output, and the browser would show the raw
 * codes (`[36mINFO [0m`) instead of the colours.
 */
export const stripAnsi = (text: string): string => text.replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, '');

/** One response of a log source. Expected states (pod starting, job gone) come as `available: false` plus a `reason`. */
export interface LogsSnapshot {
  logs: string;
  available: boolean;
  reason: string | null;
  /**
   * Whether to ask again after this response. Omit it to follow the panel's `active` prop; set it when the
   * response itself says the source ended (e.g. the training just finished), before `active` re-renders.
   */
  keepPolling?: boolean;
}

/** Props of {@link LogsPanel}. */
export interface LogsPanelProps {
  /** Text of the summary line, already including status details. */
  title: string;
  /** Short text next to the Copy button, usually the pod name. */
  meta?: React.ReactNode;
  /** Extra controls placed in the Copy row (e.g. a toggle). */
  actions?: React.ReactNode;
  /** Note shown above the log (e.g. that the logs are the last received). */
  notice?: React.ReactNode;
  /** Logs to show before the first response, e.g. those kept from a previous mount. */
  initialLogs?: string;
  /** Text shown while there are no lines; defaults to the `reason` of the last response. */
  placeholder?: string;
  /** Asks for the logs. Must honour `signal` so a stale request does not overwrite a newer one. */
  fetchLogs: (signal: AbortSignal) => Promise<LogsSnapshot>;
  /** Whether the source is still producing logs: only then is the next poll scheduled. */
  active: boolean;
  /** When `false` nothing is requested at all (the logs of an ended source were already kept). Defaults to `true`. */
  pollingEnabled?: boolean;
  /** Keeps polling but renders nothing, for a source that may still turn out to have no logs. */
  hidden?: boolean;
  /** After a 404 the polling stops until this value changes. */
  reloadToken?: unknown;
  /** Opens the section initially. */
  defaultOpen?: boolean;
  /** Message of the error line when a request fails with something other than the API's own message. */
  errorFallback: string;
  /** Called after each successful response, e.g. to keep it outside this component. */
  onSnapshot?: (snapshot: LogsSnapshot) => void;
}

/**
 * Collapsible live log: polls `fetchLogs` every few seconds with chained timeouts (a slow response never
 * overlaps the next request) and keeps the view following the end unless the user scrolls up. Every response
 * replaces the previous text, because the sources return the last lines each time. Render it with a `key`
 * identifying the source: its polling state belongs to one source and is reset by remounting.
 */
export const LogsPanel = ({
  title,
  meta,
  actions,
  notice,
  initialLogs = '',
  placeholder,
  fetchLogs,
  active,
  pollingEnabled = true,
  hidden = false,
  reloadToken,
  defaultOpen = false,
  errorFallback,
  onSnapshot,
}: LogsPanelProps) => {
  const styles = useStyles2(getModelViewStyles);
  const documentStyles = useStyles2(getFormLayoutStyles);
  const [logs, setLogs] = useState(() => stripAnsi(initialLogs));
  const [lastReason, setLastReason] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [stoppedOnNotFound, setStoppedOnNotFound] = useState(false);
  const logRef = useRef<HTMLPreElement>(null);
  const stuckToBottom = useRef(true);

  // Read by the polling effect without being dependencies: a new function or flag must not restart it
  const latest = useRef({ fetchLogs, active, onSnapshot });
  useEffect(() => {
    latest.current = { fetchLogs, active, onSnapshot };
  });

  // After a 404 the source is only asked again when the owner changes `reloadToken`
  const retryToken = stoppedOnNotFound ? reloadToken : undefined;

  useEffect(() => {
    if (!pollingEnabled) {
      return;
    }
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      let keepPolling: boolean;
      try {
        const snapshot = await latest.current.fetchLogs(controller.signal);
        if (controller.signal.aborted) {
          return;
        }
        // An empty response (pod restarting) must not blank the lines already read
        const cleanLogs = stripAnsi(snapshot.logs);
        setLogs((previous) => cleanLogs || previous);
        setLastReason(snapshot.reason);
        setError(undefined);
        setStoppedOnNotFound(false);
        latest.current.onSnapshot?.(snapshot);
        keepPolling = snapshot.keepPolling ?? latest.current.active;
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }
        setError(describeApiError(err, errorFallback));
        if (isNotFound(err)) {
          // Polling a missing resource will not fix it
          setStoppedOnNotFound(true);
          return;
        }
        keepPolling = latest.current.active;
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
  }, [pollingEnabled, retryToken, errorFallback]);

  const scrollToBottomIfFollowing = useCallback(() => {
    const element = logRef.current;
    if (element && stuckToBottom.current) {
      element.scrollTop = element.scrollHeight;
    }
  }, []);

  useLayoutEffect(scrollToBottomIfFollowing, [logs, scrollToBottomIfFollowing]);

  const handleScroll = useCallback(() => {
    const element = logRef.current;
    if (element) {
      stuckToBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight <= STICK_TO_BOTTOM_TOLERANCE_PX;
    }
  }, []);

  if (hidden) {
    return null;
  }

  return (
    // A closed <details> has no layout, so the log is scrolled to the end when it is opened
    <details className={documentStyles.documentDetails} open={defaultOpen} onToggle={scrollToBottomIfFollowing}>
      <summary className={documentStyles.documentSummary}>{title}</summary>
      <div className={styles.logsContent}>
        <div className={styles.row}>
          {meta && <span className={cx(styles.muted, styles.mono)}>{meta}</span>}
          {actions}
          <ClipboardButton getText={() => logs} disabled={!logs} variant="secondary" size="sm" icon="copy" style={{ marginLeft: 'auto' }}>
            Copy
          </ClipboardButton>
        </div>
        {notice}
        {error && <p className={styles.errorLine}>{error}</p>}
        {logs ? (
          <pre ref={logRef} className={styles.logsBody} onScroll={handleScroll}>
            {logs}
          </pre>
        ) : (
          !error && <p className={styles.cardHint}>{placeholder ?? lastReason ?? 'Waiting for the first log lines…'}</p>
        )}
      </div>
    </details>
  );
};
