import React, { useState } from 'react';
import { css, cx } from '@emotion/css';
import { dateTime, GrafanaTheme2 } from '@grafana/data';
import { locationService } from '@grafana/runtime';
import { Alert, Button, ConfirmModal, Stack, useStyles2, useTheme2 } from '@grafana/ui';
import { getConnectionDetailsStyles, getStatusStyle } from 'pages/connections/details/connectionDetails.styles';
import { PipelineExecution } from 'services/inferencePipelinesService';
import { mlUrls, PipelineConfig, pipelineFromThing } from '../../pipelineThing';
import { ROUTES } from 'app-constants';
import { prefixRoute } from 'utils/utils.routing';
import type { PipelineDetailsScene } from '../PipelineDetailsScene';

/**
 * Pipeline-specific tab, the counterpart of the Kubernetes tab of connections: configuration and
 * controls of the pipeline, the Thing properties it reads, where it publishes and its recent runs.
 */
export const InferencePipelineTab = ({ scene }: { scene: PipelineDetailsScene }) => {
  const styles = useStyles2(getConnectionDetailsStyles);
  const layoutStyles = useStyles2(getLayoutStyles);
  const { thing, executions, executionsError, runningAction, actionMessage } = scene.useState();
  const [isReloading, setIsReloading] = useState(false);

  if (!thing) {
    return <div>No pipeline data available.</div>;
  }
  const pipeline = pipelineFromThing(thing);

  const handleReload = async () => {
    setIsReloading(true);
    await scene.reloadPipeline();
    setIsReloading(false);
  };

  return (
    <>
      <div className={styles.k8sHeader}>
        <h3>Inference pipeline</h3>
        <button
          className={`${styles.reloadButton} ${isReloading ? styles.loading : ''}`}
          onClick={(e) => { e.preventDefault(); handleReload(); }}
          disabled={isReloading}
        >
          Reload
          <span className={isReloading ? styles.spinner : ''} style={{ marginLeft: '5px' }}>↻</span>
        </button>
      </div>
      <div className={layoutStyles.notices}>
        {(runningAction === 'pause' || runningAction === 'resume') && (
          // The Things service takes about 11 s to update an existing Thing, which would look like a hang
          <Alert severity="info" title={runningAction === 'pause' ? 'Pausing the pipeline…' : 'Resuming the pipeline…'}>
            This takes about 10 seconds, because the Things service is slow to update the pipeline Thing.
          </Alert>
        )}
        {actionMessage && (
          <Alert severity={actionMessage.severity} title={actionMessage.text} onRemove={scene.clearActionMessage} />
        )}
      </div>
      <div className={styles.innerScroll}>
        <div className={layoutStyles.cards}>
          <PipelineInfoCard scene={scene} pipeline={pipeline} isActionRunning={runningAction !== undefined} />
          <OutputEventsCard pipeline={pipeline} />
          <DataMappingCard pipeline={pipeline} />
          <StaticInputsCard pipeline={pipeline} />
        </div>
        <div>
          <ExecutionsCard executions={executions} executionsError={executionsError} />
        </div>
      </div>
    </>
  );
};

const PipelineInfoCard = ({ scene, pipeline, isActionRunning }: { scene: PipelineDetailsScene; pipeline: PipelineConfig; isActionRunning: boolean }) => {
  const styles = useStyles2(getConnectionDetailsStyles);
  const theme = useTheme2();
  const [isDeleteModalOpen, setDeleteModalOpen] = useState(false);
  const isActive = pipeline.status === 'active';

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <h3 className={styles.title}>{pipeline.name}</h3>
        <div className={getStatusStyle(pipeline.status, theme)}>{pipeline.status}</div>
      </div>
      <div className={`${styles.detailsList} ${styles.scrollLess}`}>
        <DetailRow label="Pipeline id">{pipeline.id}</DetailRow>
        <DetailRow label="Schedule (cron)"><span className={styles.monoValue}>{pipeline.cron || '—'}</span></DetailRow>
        <DetailRow label="Model" last>{pipeline.mlModel || '—'}</DetailRow>
      </div>
      <div className={styles.containersSection}>
        <Stack direction="row" gap={1} wrap="wrap">
          <Button icon="play" onClick={scene.runNow} disabled={isActionRunning}>
            Run now
          </Button>
          <Button variant="secondary" icon={isActive ? 'pause' : 'play'} onClick={scene.togglePause} disabled={isActionRunning}>
            {isActive ? 'Pause' : 'Resume'}
          </Button>
          <Button variant="secondary" icon="pen" onClick={() => locationService.push(mlUrls.editPipeline(pipeline.id))} disabled={isActionRunning}>
            Edit
          </Button>
          <Button variant="secondary" icon="copy" onClick={() => locationService.push(mlUrls.duplicatePipeline(pipeline.id))} disabled={isActionRunning}>
            Duplicate
          </Button>
          <Button variant="destructive" fill="outline" icon="trash-alt" onClick={() => setDeleteModalOpen(true)} disabled={isActionRunning}>
            Delete
          </Button>
        </Stack>
      </div>
      <ConfirmModal
        isOpen={isDeleteModalOpen}
        title="Delete pipeline"
        body={`Delete the pipeline "${pipeline.name}"? Its Kubernetes CronJob is removed and it will not run again.`}
        confirmText="Delete"
        onConfirm={() => { setDeleteModalOpen(false); scene.deletePipeline(); }}
        onDismiss={() => setDeleteModalOpen(false)}
      />
    </div>
  );
};

const DataMappingCard = ({ pipeline }: { pipeline: PipelineConfig }) => {
  const styles = useStyles2(getConnectionDetailsStyles);
  const sourceThings = Object.entries(pipeline.sourceThings);

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <h4 className={styles.title}>Input data</h4>
      </div>
      {sourceThings.length === 0 && <div className={styles.detailsList}><span className={styles.detailLabel}>No input Things.</span></div>}
      {sourceThings.map(([thingId, mappings]) => (
        <div key={thingId} className={styles.containersSection}>
          <h4 className={styles.sectionTitle}>
            <a
              href={prefixRoute(`${ROUTES.Things}/${encodeURIComponent(thingId)}`)}
              onClick={(e) => { e.preventDefault(); locationService.push(prefixRoute(`${ROUTES.Things}/${encodeURIComponent(thingId)}`)); }}
            >
              {thingId}
            </a>
          </h4>
          <div className={`${styles.detailsList} ${styles.scrollLess}`}>
            {mappings.map((mapping, index) => (
              <DetailRow key={`${mapping.property}-${index}`} label={mapping.property} last={index === mappings.length - 1}>
                &rarr; <span className={styles.monoValue}>{mapping.mapping_key}</span>
              </DetailRow>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

/** Fixed model inputs: the same value on every run, shown with its type (text in quotes, as it is sent). */
const StaticInputsCard = ({ pipeline }: { pipeline: PipelineConfig }) => {
  const styles = useStyles2(getConnectionDetailsStyles);
  const staticInputs = Object.entries(pipeline.staticInputs);
  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <h4 className={styles.title}>Fixed values</h4>
      </div>
      <div className={`${styles.detailsList} ${styles.scrollLess}`}>
        {staticInputs.length === 0 && <span className={styles.detailLabel}>No fixed values.</span>}
        {staticInputs.map(([name, value], index) => (
          <DetailRow key={name} label={name} last={index === staticInputs.length - 1}>
            <span className={styles.monoValue}>{JSON.stringify(value)}</span>
          </DetailRow>
        ))}
      </div>
    </div>
  );
};

const OutputEventsCard = ({ pipeline }: { pipeline: PipelineConfig }) => {
  const styles = useStyles2(getConnectionDetailsStyles);
  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <h4 className={styles.title}>Output events</h4>
      </div>
      <div className={`${styles.detailsList} ${styles.scrollLess}`}>
        {pipeline.targetEvents.length === 0 && <span className={styles.detailLabel}>No output events.</span>}
        {pipeline.targetEvents.map((targetEvent, index) => (
          <DetailRow key={`${targetEvent.topic}-${targetEvent.event_type}`} label={targetEvent.event_type} last={index === pipeline.targetEvents.length - 1}>
            Kafka topic <span className={styles.monoValue}>{targetEvent.topic}</span>
          </DetailRow>
        ))}
      </div>
    </div>
  );
};

const ExecutionsCard = ({ executions, executionsError }: { executions: PipelineExecution[]; executionsError?: string }) => {
  const styles = useStyles2(getConnectionDetailsStyles);
  const executionStyles = useStyles2(getExecutionStyles);
  const theme = useTheme2();

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <h4 className={styles.title}>Executions</h4>
        <span className={styles.badge}>{executions.length}</span>
      </div>
      {/* Kubernetes removes finished Jobs shortly after they end (ttlSecondsAfterFinished), so only recent runs are listed */}
      <div className={executionStyles.hint}>Kubernetes Jobs of the pipeline. Finished runs are only kept for about a minute.</div>
      {executionsError && <Alert severity="warning" title={executionsError} />}
      <div className={styles.scrollingRowsContainer}>
        {executions.length === 0 && !executionsError && <div className={executionStyles.empty}>No recent executions.</div>}
        {executions.map((execution, index) => (
          <div key={execution.name} className={`${executionStyles.row} ${index === executions.length - 1 ? styles.lastLogRow : ''}`}>
            <div className={styles.index}>{index}</div>
            <div className={executionStyles.time}>
              {execution.start_time ? dateTime(execution.start_time).format('YYYY-MM-DD HH:mm:ss') : 'Not started'}
            </div>
            <div className={cx(executionStyles.status, getStatusStyle(execution.status, theme))}>{execution.status}</div>
            <div className={styles.contentArea}>
              <div className={styles.message}>{execution.name}</div>
              <div className={styles.metaWrapper}>
                <span className={styles.badge}>{isManualRun(execution) ? 'manual' : 'scheduled'}</span>
                <span className={styles.path}>{formatDuration(execution)}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const DetailRow = ({ label, last = false, children }: { label: string; last?: boolean; children: React.ReactNode }) => {
  const styles = useStyles2(getConnectionDetailsStyles);
  return (
    <div className={`${styles.detailItem} ${last ? styles.borderLess : ''}`}>
      <span className={styles.detailLabel}>{label}</span>
      <span className={styles.detailValue}>{children}</span>
    </div>
  );
};

/** "Run now" creates the Job as `<cronjob>-manual-<suffix>`; the scheduled ones are named by the CronJob. */
const isManualRun = (execution: PipelineExecution) => execution.name.includes('-manual-');

const formatDuration = (execution: PipelineExecution): string => {
  if (!execution.start_time) {
    return '';
  }
  if (!execution.completion_time) {
    return execution.status === 'running' ? 'running…' : '';
  }
  const seconds = Math.round((dateTime(execution.completion_time).valueOf() - dateTime(execution.start_time).valueOf()) / 1000);
  return seconds < 60 ? `took ${seconds}s` : `took ${Math.floor(seconds / 60)}m ${seconds % 60}s`;
};

const getLayoutStyles = () => ({
  // The details page stretches its direct children; the notices must only take the height they need
  notices: css`
    flex: none !important;
    &:empty {
      display: none;
    }
    & > div:last-child {
      margin-bottom: 0;
    }
  `,
  // The column scrolls instead of shrinking its cards, which would overlap the buttons
  cards: css`
    && > div {
      flex: none;
    }
  `,
});

const getExecutionStyles = (theme: GrafanaTheme2) => ({
  row: css`
    display: grid;
    /* The job name has its own line: the column is too narrow for it on small screens */
    grid-template-columns: auto minmax(0, 1fr) 100px;
    grid-template-areas: 'index time status' '. content content';
    align-items: center;
    gap: ${theme.spacing(0.5, 2)};
    padding: ${theme.spacing(1)};
    border-bottom: 1px solid ${theme.colors.border.weak};
    &:hover {
      background-color: ${theme.colors.action.hover};
    }
    ${theme.breakpoints.down('sm')} {
      grid-template-columns: 35px minmax(0, 1fr);
      grid-template-areas: 'index time' '. status' '. content';
    }
  `,
  time: css`
    grid-area: time;
    color: ${theme.colors.text.secondary};
  `,
  status: css`
    grid-area: status;
  `,
  hint: css`
    padding: ${theme.spacing(1, 2, 0)};
    font-size: ${theme.typography.bodySmall.fontSize};
    color: ${theme.colors.text.secondary};
  `,
  empty: css`
    padding: ${theme.spacing(2)};
    color: ${theme.colors.text.disabled};
  `,
});
