import React from 'react';
import { css, cx } from '@emotion/css';
import { dateTime, GrafanaTheme2 } from '@grafana/data';
import { locationService } from '@grafana/runtime';
import { Alert, Badge, Button, Icon, Tooltip, useStyles2 } from '@grafana/ui';
import { getModelViewStyles, toneColor } from 'pages/machineLearning/models/list/modelView.styles';
import { PipelineExecution } from 'services/inferencePipelinesService';
import { pipelineFromThing } from '../../pipelineThing';
import { describeCron, humanizePipelineDescription } from '../../form/pipelinePayload';
import { ROUTES } from 'app-constants';
import { prefixRoute } from 'utils/utils.routing';
import { getOpenTwinsPermissions } from 'utils/utils.permissions';
import type { PipelineDetailsScene } from '../PipelineDetailsScene';

const EXECUTION_STATUS_TONES = { succeeded: 'success', failed: 'error', running: 'info' } as const;

// Facts on the left, toolbar on the right; the toolbar wraps below the facts on narrow widths
const toolbarRowClassName = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
`;

const toolbarClassName = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-left: auto;
`;

// The tab is a flex column: notices only take the height they need
const noticesClassName = css`
  flex: none;
  & > div:last-child {
    margin-bottom: 0;
  }
`;

/**
 * Pipeline-specific tab, in the visual language of the Version tab of a model: what the pipeline reads,
 * where it publishes, its fixed values and its recent runs. It also holds the run and pause controls;
 * edit, duplicate, reload and delete live in the page header.
 */
export const PipelineTab = ({ scene }: { scene: PipelineDetailsScene }) => {
  const styles = useStyles2(getModelViewStyles);
  const layoutStyles = useStyles2(getLayoutStyles);
  const { thing, executions, executionsError, runningAction, actionMessage } = scene.useState();

  if (!thing) {
    return <div>No pipeline data available.</div>;
  }
  const pipeline = pipelineFromThing(thing);
  const sourceThings = Object.entries(pipeline.sourceThings);
  const staticInputs = Object.entries(pipeline.staticInputs);
  const isActionRunning = runningAction !== undefined;
  const isActive = pipeline.status === 'active';
  const isChangingStatus = runningAction === 'pause' || runningAction === 'resume';
  // A failed delete is shown under the page header, where its button is
  const tabMessage = actionMessage?.action === 'delete' ? undefined : actionMessage;

  return (
    <div className={layoutStyles.tabContainer}>
      <div className={layoutStyles.tab}>
        <section className={cx(styles.card, layoutStyles.fixedHeight)}>
          {thing.description && (
            <p className={styles.stageDescription}>{humanizePipelineDescription(thing.description, pipeline.cron)}</p>
          )}
          <div className={toolbarRowClassName}>
            <div className={styles.facts}>
              {/* Schedule and model are already in the Details card */}
              <span>
                {sourceThings.length} input {sourceThings.length === 1 ? 'Thing' : 'Things'}
              </span>
              <span>
                {staticInputs.length} fixed {staticInputs.length === 1 ? 'value' : 'values'}
              </span>
              <span>
                {pipeline.targetEvents.length} output {pipeline.targetEvents.length === 1 ? 'event' : 'events'}
              </span>{' '}
            </div>
            {getOpenTwinsPermissions().canEdit && (
              <div className={toolbarClassName}>
                {/* A paused pipeline's main action is to resume it, so Resume takes the primary style then */}
                <Button
                  variant={isActive ? 'primary' : 'secondary'}
                  icon="bolt"
                  onClick={scene.runNow}
                  disabled={isActionRunning}
                >
                  Run now
                </Button>
                <Button
                  variant={isActive ? 'secondary' : 'primary'}
                  icon={isActive ? 'pause' : 'play'}
                  onClick={scene.togglePause}
                  disabled={isActionRunning}
                >
                  {isActive ? 'Pause' : 'Resume'}
                </Button>
              </div>
            )}
          </div>
        </section>

        {(isChangingStatus || tabMessage) && (
          <div className={noticesClassName}>
            {isChangingStatus && (
              // The Things service takes about 11 s to update an existing Thing, which would look like a hang
              <Alert
                severity="info"
                title={runningAction === 'pause' ? 'Pausing the pipeline…' : 'Resuming the pipeline…'}
              >
                This may take a moment.
              </Alert>
            )}
            {tabMessage && (
              <Alert severity={tabMessage.severity} title={tabMessage.text} onRemove={scene.clearActionMessage} />
            )}
          </div>
        )}

        <div className={layoutStyles.columns}>
          {/* Runs come first in the DOM so they lead the single-column layout: they are what changes on this tab */}
          <div className={layoutStyles.runsColumn}>
            <section className={cx(styles.card, layoutStyles.fixedHeight)}>
              <h4 className={styles.cardTitle}>Details</h4>
              <dl className={styles.keyValues}>
                <dt>Pipeline id</dt>
                <dd>{pipeline.id}</dd>
                <dt>Schedule (cron)</dt>
                <dd>
                  {pipeline.cron ? (
                    <>
                      {describeCron(pipeline.cron)}{' '}
                      <span className={cx(styles.mono, styles.muted)}>{pipeline.cron}</span>
                    </>
                  ) : (
                    '—'
                  )}
                </dd>
                <dt>Model</dt>
                <dd>{pipeline.mlModel || '—'}</dd>
              </dl>
            </section>

            <section className={cx(styles.card, layoutStyles.runs)}>
              <h4 className={styles.cardTitle}>Runs</h4>
              {/* Kubernetes removes finished Jobs shortly after they end (ttlSecondsAfterFinished), so only recent runs are listed */}
              <p className={styles.cardHint}>
                Kubernetes Jobs of the pipeline. Finished runs are only kept for about a minute.
              </p>
              {executionsError && <Alert severity="warning" title={executionsError} />}
              {executions.length === 0 && !executionsError && (
                <div className={styles.emptyState}>
                  No runs right now. Use Run now to start one
                  {isActive && pipeline.cron ? (
                    <>
                      , or wait for the next scheduled run ({describeCron(pipeline.cron)},{' '}
                      <span className={styles.mono}>{pipeline.cron}</span>)
                    </>
                  ) : (
                    ''
                  )}
                  .
                </div>
              )}
              {executions.length > 0 && (
                <div className={layoutStyles.scrollBox}>
                  <table className={cx(styles.table, layoutStyles.runsTable)}>
                    <thead>
                      <tr>
                        <th>Started</th>
                        <th>Status</th>
                        <th>Trigger</th>
                        <th>Duration</th>
                      </tr>
                    </thead>
                    <tbody>
                      {executions.map((execution) => (
                        <tr key={execution.name}>
                          <td>
                            {/* Half a page is too narrow for the date and the Job name; both stay readable on hover */}
                            <Tooltip
                              content={`${execution.start_time ? dateTime(execution.start_time).format('YYYY-MM-DD HH:mm:ss') : 'Not started'} · Job ${execution.name}`}
                            >
                              <span>
                                {execution.start_time
                                  ? dateTime(execution.start_time).format('HH:mm:ss')
                                  : 'Not started'}
                              </span>
                            </Tooltip>
                          </td>
                          <td>
                            <Badge
                              text={execution.status}
                              icon={execution.status === 'running' ? 'spinner' : undefined}
                              color={toneColor(
                                EXECUTION_STATUS_TONES[execution.status as keyof typeof EXECUTION_STATUS_TONES] ??
                                  'warning'
                              )}
                            />
                          </td>
                          <td>
                            <Tooltip content={isManualRun(execution) ? 'Manual (Run now)' : 'Scheduled'}>
                              <Icon
                                name={isManualRun(execution) ? 'bolt' : 'clock-nine'}
                                aria-label={isManualRun(execution) ? 'manual' : 'scheduled'}
                              />
                            </Tooltip>
                          </td>
                          <td>{formatDuration(execution)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          <div className={layoutStyles.config}>
            <section className={styles.card}>
              <h4 className={styles.cardTitle}>Reads from</h4>
              <p className={styles.cardHint}>Properties of these Things are sent to the model on every run.</p>
              {sourceThings.length === 0 && <div className={styles.emptyState}>No input Things.</div>}
              {sourceThings.map(([thingId, mappings]) => {
                const thingUrl = prefixRoute(`${ROUTES.Things}/${encodeURIComponent(thingId)}`);
                return (
                  <div key={thingId}>
                    <a
                      className={styles.mono}
                      href={thingUrl}
                      onClick={(event) => {
                        event.preventDefault();
                        locationService.push(thingUrl);
                      }}
                    >
                      {thingId}
                    </a>
                    <div className={styles.chips}>
                      {mappings.map((mapping, index) => (
                        <span key={`${mapping.property}-${index}`} className={styles.chip}>
                          <span className={styles.chipName}>{mapping.property}</span>
                          <span className={styles.chipType}>&rarr; {mapping.mapping_key}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </section>

            <section className={styles.card}>
              <h4 className={styles.cardTitle}>Publishes</h4>
              <p className={styles.cardHint}>Each prediction is published as an event on its Kafka topic.</p>
              {pipeline.targetEvents.length === 0 && <div className={styles.emptyState}>No output events.</div>}
              <dl className={styles.keyValues}>
                {pipeline.targetEvents.map((targetEvent) => (
                  <React.Fragment key={`${targetEvent.topic}-${targetEvent.event_type}`}>
                    <dt>{targetEvent.event_type}</dt>
                    <dd>{targetEvent.topic}</dd>
                  </React.Fragment>
                ))}
              </dl>
            </section>

            <section className={styles.card}>
              <h4 className={styles.cardTitle}>Fixed values</h4>
              <p className={styles.cardHint}>Model inputs that are sent with the same value on every run.</p>
              {staticInputs.length === 0 ? (
                <div className={styles.emptyState}>No fixed values.</div>
              ) : (
                <dl className={styles.keyValues}>
                  {staticInputs.map(([name, value]) => (
                    <React.Fragment key={name}>
                      <dt>{name}</dt>
                      <dd>{JSON.stringify(value)}</dd>
                    </React.Fragment>
                  ))}
                </dl>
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
 * scrolling box is a flex/grid item with `min-height: 0`, so the tab never grows past the panel: the Runs
 * table scrolls inside its card and the right column scrolls inside itself. Below 880px of the tab (not of
 * the window) the columns stack and the tab scrolls as a whole, with the runs capped in height.
 */
const getLayoutStyles = (theme: GrafanaTheme2) => ({
  // A grid cannot query its own width, so this wrapper is the container the layout responds to
  tabContainer: css`
    container: pipeline-tab / inline-size;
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
    @container pipeline-tab (max-width: 880px) {
      overflow: auto;
    }
  `,
  columns: css`
    flex: 1 1 0;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
    grid-template-areas: 'config runs';
    gap: ${theme.spacing(2)};
    @container pipeline-tab (max-width: 880px) {
      display: flex;
      flex-direction: column;
      flex: none;
      min-height: auto;
      overflow: visible;
    }
  `,
  // The shared card keeps its children from shrinking; this overrides that where a box must scroll
  fixedHeight: css`
    flex: none;
  `,
  // Details on top at natural height, Runs filling the rest of the column
  runsColumn: css`
    grid-area: runs;
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(2)};
    min-width: 0;
    min-height: 0;
    @container pipeline-tab (max-width: 880px) {
      order: -1;
      flex: none;
      min-height: auto;
      overflow: visible;
    }
  `,
  runs: css`
    flex: 1 1 0;
    min-height: 0;
    @container pipeline-tab (max-width: 880px) {
      flex: none;
      min-height: auto;
    }
  `,
  config: css`
    grid-area: config;
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(2)};
    min-width: 0;
    min-height: 0;
    overflow-y: auto;
    /* The cards keep their height and the column scrolls, instead of squeezing them */
    & > section {
      flex: none;
    }
    @container pipeline-tab (max-width: 880px) {
      /* Stacked: natural height, no scroll of its own. The app's min-height: 0 on divs would otherwise let it shrink */
      flex: none;
      min-height: auto;
      overflow: visible;
    }
  `,
  scrollBox: css`
    && {
      flex: 1 1 0;
    }
    min-height: 0;
    overflow: auto;
    @container pipeline-tab (max-width: 880px) {
      && {
        flex: none;
      }
      max-height: 360px;
    }
  `,
  runsTable: css`
    th {
      position: sticky;
      top: 0;
      z-index: 1;
      background: ${theme.colors.background.primary};
    }
  `,
});

/** "Run now" creates the Job as `<cronjob>-manual-<suffix>`; the scheduled ones are named by the CronJob. */
const isManualRun = (execution: PipelineExecution) => execution.name.includes('-manual-');

const formatDuration = (execution: PipelineExecution): string => {
  if (!execution.start_time) {
    return '';
  }
  if (!execution.completion_time) {
    return execution.status === 'running' ? 'running…' : '';
  }
  const seconds = Math.round(
    (dateTime(execution.completion_time).valueOf() - dateTime(execution.start_time).valueOf()) / 1000
  );
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
};
