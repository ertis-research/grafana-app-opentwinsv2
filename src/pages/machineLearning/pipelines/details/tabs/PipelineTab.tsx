import React from 'react';
import { css, cx } from '@emotion/css';
import { dateTime, GrafanaTheme2 } from '@grafana/data';
import { locationService } from '@grafana/runtime';
import { Alert, Badge, Button, Icon, RefreshPicker, Tooltip, useStyles2 } from '@grafana/ui';
import { AUTO_REFRESH_INTERVALS } from 'pages/machineLearning/models/list/MachineLearningListScene';
import { getModelViewStyles, toneColor } from 'pages/machineLearning/models/list/modelView.styles';
import { PipelineExecution } from 'services/inferencePipelinesService';
import { pipelineFromThing } from '../../pipelineThing';
import { ROUTES } from 'app-constants';
import { prefixRoute } from 'utils/utils.routing';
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
 * where it publishes, its fixed values and its recent runs. It also holds the run, pause and reload controls;
 * edit, duplicate and delete live in the page header.
 */
export const PipelineTab = ({ scene }: { scene: PipelineDetailsScene }) => {
  const styles = useStyles2(getModelViewStyles);
  const layoutStyles = useStyles2(getLayoutStyles);
  const { thing, executions, executionsError, runningAction, actionMessage, autoRefreshInterval, isRefreshing } =
    scene.useState();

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
    <div className={styles.tabContent}>
      <section className={styles.card}>
        {thing.description && <p className={styles.stageDescription}>{thing.description}</p>}
        <div className={toolbarRowClassName}>
          <div className={styles.facts}>
            {/* Schedule, model and status are already in the Details card and the page header */}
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
          <div className={toolbarClassName}>
            <RefreshPicker
              text="Reload"
              tooltip="Reload the pipeline now, or choose how often it reloads by itself"
              intervals={AUTO_REFRESH_INTERVALS}
              value={autoRefreshInterval}
              isLoading={isRefreshing}
              onRefresh={scene.reloadPipeline}
              onIntervalChanged={scene.setAutoRefreshInterval}
            />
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

      <div className={layoutStyles.columnsContainer}>
        <div className={layoutStyles.columns}>
          {/* Runs come first in the DOM so they lead the single-column layout: they are what changes on this tab */}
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
                    , or wait for the next scheduled run (<span className={styles.mono}>{pipeline.cron}</span>)
                  </>
                ) : (
                  ''
                )}
                .
              </div>
            )}
            {executions.length > 0 && (
              <table className={styles.table}>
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
                            {execution.start_time ? dateTime(execution.start_time).format('HH:mm:ss') : 'Not started'}
                          </span>
                        </Tooltip>
                      </td>
                      <td>
                        <Badge
                          text={execution.status}
                          icon={execution.status === 'running' ? 'spinner' : undefined}
                          color={toneColor(
                            EXECUTION_STATUS_TONES[execution.status as keyof typeof EXECUTION_STATUS_TONES] ?? 'warning'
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
            )}
          </section>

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

            <section className={styles.card}>
              <h4 className={styles.cardTitle}>Details</h4>
              <dl className={styles.keyValues}>
                <dt>Pipeline id</dt>
                <dd>{pipeline.id}</dd>
                <dt>Schedule (cron)</dt>
                <dd>{pipeline.cron || '—'}</dd>
                <dt>Model</dt>
                <dd>{pipeline.mlModel || '—'}</dd>
              </dl>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Configuration on the left and runs on the right, both starting at the top so the runs need no scrolling.
 * Below `lg` it is a single column, with the runs first.
 */
const getLayoutStyles = (theme: GrafanaTheme2) => ({
  // A grid cannot query its own width, so this wrapper is the container the columns respond to
  columnsContainer: css`
    container: pipeline-tab / inline-size;
  `,
  columns: css`
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    grid-template-areas: 'config runs';
    /* Stretched: the Runs card runs as tall as the whole configuration column, so both columns end together */
    align-items: stretch;
    gap: ${theme.spacing(2)};
    /*
     * Sized by the tab, not the window: Grafana's side menu and the tab menu take a varying share of the
     * width, and below ~880px each column is too narrow for the topics and the runs table.
     */
    @container pipeline-tab (max-width: 880px) {
      grid-template-columns: minmax(0, 1fr);
      grid-template-areas: 'runs' 'config';
    }
  `,
  runs: css`
    grid-area: runs;
  `,
  config: css`
    grid-area: config;
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(2)};
    min-width: 0;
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
