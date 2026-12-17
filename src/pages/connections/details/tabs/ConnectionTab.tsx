import React from 'react';
import { css, cx } from '@emotion/css';
import { dateTime, GrafanaTheme2 } from '@grafana/data';
import { Badge, BadgeColor, Tooltip, useStyles2 } from '@grafana/ui';
import { getModelViewStyles } from 'pages/machineLearning/models/list/modelView.styles';
import { ConfigMap, Container, Log, Pod } from 'types/k8s.types';
import { WoTThing } from 'types/wot.types';
import { toConnectionRunStatus } from '../../connectionStatus';

const DATE_TIME_FORMAT = 'YYYY-MM-DD HH:mm:ss';

/** Badge colour of a log level; anything unrecognised stays neutral. */
const logLevelColor = (level: string): BadgeColor => {
  switch (level.toLowerCase()) {
    case 'error':
    case 'err':
    case 'fatal':
      return 'red';
    case 'warn':
    case 'warning':
      return 'orange';
    case 'info':
      return 'blue';
    default:
      return 'darkgrey';
  }
};

const formatDateTime = (value: Date | string): string => dateTime(value).format(DATE_TIME_FORMAT);

interface ConnectionTabProps {
  thing: WoTThing;
  /** Pod running the connection; undefined or null when it has none or the request failed. */
  podInfo: Pod | null | undefined;
  /** Log lines of the pod; undefined or empty when there are none. */
  podlogs: Log[] | null | undefined;
  /** ConfigMap holding the Benthos configuration of the connection. */
  configMapInfo: ConfigMap | null | undefined;
}

/**
 * Connection-specific tab, in the visual language of the Pipeline tab: the status of the pod that runs the
 * connection, its recent activity and configuration, and the Kubernetes details. It has no reload button of its
 * own: the one in the page header refreshes the pod, the ConfigMap and the logs.
 */
export const ConnectionTab = ({ thing, podInfo, podlogs, configMapInfo }: ConnectionTabProps) => {
  const styles = useStyles2(getModelViewStyles);
  const layoutStyles = useStyles2(getLayoutStyles);

  const status = toConnectionRunStatus(podInfo);
  const logs = podlogs ?? [];
  const configFiles = Object.entries(configMapInfo?.Data ?? {});
  const containers = podInfo?.Containers ?? [];
  // The pod only has a start time while it exists; the ConfigMap outlives it and says when the connection was created
  const startedAt = podInfo?.StartTime ? { label: 'Started', value: podInfo.StartTime } : undefined;
  const createdAt = configMapInfo?.CreationTime ? { label: 'Created', value: configMapInfo.CreationTime } : undefined;
  const timeFact = startedAt ?? createdAt;

  return (
    <div className={layoutStyles.tabContainer}>
      <div className={layoutStyles.tab}>
        <section className={cx(styles.card, layoutStyles.fixedHeight)}>
          {thing.description && <p className={styles.stageDescription}>{thing.description}</p>}
          <div className={styles.facts}>
            <Badge text={status.label} color={status.color} />
            {timeFact && (
              <span>
                {timeFact.label} {formatDateTime(timeFact.value)} ({dateTime(timeFact.value).fromNow()})
              </span>
            )}
          </div>
        </section>

        <div className={layoutStyles.columns}>
          <div className={layoutStyles.column}>
            <section className={cx(styles.card, layoutStyles.fillingCard,)}>
              <h4 className={styles.cardTitle}>Configuration</h4>
              <p className={styles.cardHint}>Files of the ConfigMap the pod starts with.</p>
              {configFiles.length === 0 ? (
                <div className={styles.emptyState}>No configuration available.</div>
              ) : (
                <div className={layoutStyles.scrollBox}>
                  {configFiles.map(([fileName, lines]) => (
                    <div key={fileName} className={layoutStyles.configFileBlock}>
                      <div className={styles.mono}>{fileName}</div>
                      <pre className={layoutStyles.configFile}>{lines.join('\n')}</pre>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className={layoutStyles.column}>
            <section className={cx(styles.card, layoutStyles.fixedHeight)}>
              <h4 className={styles.cardTitle}>Details</h4>
              <dl className={styles.keyValues}>
                <dt>Pod</dt>
                <dd>{podInfo?.Name || '—'}</dd>
                <dt>JobId</dt>
                <dd>{podInfo?.JobId || '—'}</dd>
                <dt>Namespace</dt>
                <dd>{podInfo?.Namespace || configMapInfo?.Namespace || '—'}</dd>
                <dt>ConfigMap</dt>
                <dd>{configMapInfo?.Name || '—'}</dd>
                <dt>Created</dt>
                <dd>{createdAt ? formatDateTime(createdAt.value) : '—'}</dd>
                <dt>{containers.length > 1 ? 'Containers' : 'Container'}</dt>
                <dd>
                  {containers.length === 0
                    ? podInfo
                      ? 'The pod reports no containers.'
                      : 'No pod is running.'
                    : containers.map((container: Container) => (
                        <div key={container.Name} className={layoutStyles.containerText}>
                          <span>{container.Name}</span>{' '}
                          <span className={styles.muted}>{container.Image}</span>
                        </div>
                      ))}
                </dd>
              </dl>
            </section>

            <section className={cx(styles.card, layoutStyles.fillingCard,)}>
              <h4 className={styles.cardTitle}>Activity</h4>
              <p className={styles.cardHint}>Log of the pod that runs the connection.</p>
              {logs.length === 0 ? (
                <div className={styles.emptyState}>No log lines yet.</div>
              ) : (
                <div className={layoutStyles.scrollBox}>
                  <table className={cx(styles.table, layoutStyles.logsTable)}>
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>Level</th>
                        <th>Message</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logs.map((log, index) => (
                        <tr key={index}>
                          <td>
                            <Tooltip content={formatDateTime(log.time)}>
                              <span>{dateTime(log.time).format('HH:mm:ss')}</span>
                            </Tooltip>
                          </td>
                          <td>
                            <Badge text={log.level} color={logLevelColor(log.level)} />
                          </td>
                          <td>
                            <div className={layoutStyles.logMessage}>{log.msg}</div>
                            {/* Where the line comes from matters less than what it says */}
                            {(log['@service'] || log.path) && (
                              <div className={layoutStyles.logSource}>
                                {[log['@service'] && `${log['@service']} ${log.benthos_version ?? ''}`.trim(), log.path]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Layout of the tab. Height chain: the details content panel is a bounded flex column that gives its direct
 * child `flex: 1 1 0%`, so `tabContainer` is exactly as tall as the panel. From there every ancestor of a
 * scrolling box is a flex/grid item with `min-height: 0`, so the tab never grows past the panel and only
 * the Configuration and Activity boxes scroll. Below 880px of the tab (not of the window) the columns stack
 * and the tab scrolls as a whole, with the two boxes capped in height so they keep their own scroll.
 */
const getLayoutStyles = (theme: GrafanaTheme2) => ({
  // A grid cannot query its own width, so this wrapper is the container the layout responds to
  tabContainer: css`
    container: connection-tab / inline-size;
    display: flex;
    flex-direction: column;
    min-height: 0;
  `,
  tab: css`
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(2)};
    @container connection-tab (max-width: 880px) {
      overflow: auto;
    }
  `,
  columns: css`
    flex: 1 1 0;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
    gap: ${theme.spacing(2)};
    @container connection-tab (max-width: 880px) {
      display: flex;
      flex-direction: column;
      flex: none;
    }
  `,
  column: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(2)};
    min-width: 0;
    min-height: 0;
  `,
  // The shared card keeps its children from shrinking; these override that where a box must scroll
  fixedHeight: css`
    flex: none;
  `,
  fillingCard: css`
    flex: 1 1 0;
    min-height: 0;
    @container connection-tab (max-width: 880px) {
      flex: none;
    }
  `,
  scrollBox: css`
    && {
      flex: 1 1 0;
    }
    min-height: 0;
    overflow: auto;
    @container connection-tab (max-width: 880px) {
      && {
        flex: none;
      }
      max-height: 360px;
    }
  `,
  // The shared table right-aligns its last column in monospace, which suits numbers but not a message
  logsTable: css`
    td:last-child,
    th:last-child {
      text-align: left;
      font-family: inherit;
    }
    td {
      vertical-align: top;
    }
    th {
      position: sticky;
      top: 0;
      z-index: 1;
      background: ${theme.colors.background.primary};
    }
  `,
  logMessage: css`
    overflow-wrap: anywhere;
  `,
  logSource: css`
    color: ${theme.colors.text.secondary};
    font-size: ${theme.typography.bodySmall.fontSize};
    overflow-wrap: anywhere;
  `,
  configFileBlock: css`
    & + & {
      margin-top: ${theme.spacing(1.5)};
    }
  `,
  configFile: css`
    margin: ${theme.spacing(0.5, 0, 0)};
    padding: ${theme.spacing(1.5)};
    overflow-x: auto;
    font-family: ${theme.typography.fontFamilyMonospace};
    font-size: ${theme.typography.bodySmall.fontSize};
    background: ${theme.colors.background.canvas};
    border: 1px solid ${theme.colors.border.weak};
    border-radius: ${theme.shape.radius.default};
  `,
  containerText: css`
    min-width: 0;
    overflow-wrap: anywhere;
  `,
});
