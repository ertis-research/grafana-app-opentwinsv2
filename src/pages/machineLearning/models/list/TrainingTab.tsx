import React from 'react';
import { useStyles2 } from '@grafana/ui';
import { PreviewDocument } from 'components/forms';
import type { Experiment } from 'services/mlServices';
import type { MachineLearningListScene, MachineLearningListSceneState } from './MachineLearningListScene';
import { parseLoggedValue, RunFeature } from './ludwigRun';
import { isExperimentTrainingActive, trainingStatusBadge } from './modelLifecycle';
import { getModelViewStyles } from './modelView.styles';
import { TrainingLogsPanel } from './TrainingLogsPanel';
import { FeatureChips } from './VersionTab';

/** dflow does not document the unit of `createdAt`; values below 1e11 are seconds, larger ones milliseconds. */
const formatCreatedAt = (createdAt: number | null | undefined): string | undefined => {
  if (!createdAt || createdAt < 0) {
    return undefined;
  }
  const date = new Date(createdAt < 1e11 ? createdAt * 1000 : createdAt);
  return Number.isNaN(date.getTime()) ? undefined : date.toLocaleString();
};

/** Features of a Ludwig configuration, i.e. the one a training was started with. */
const configFeatures = (config: Record<string, any> | undefined, key: string): RunFeature[] => {
  const features = parseLoggedValue(config?.[key]);
  return Array.isArray(features)
    ? features.filter((feature) => typeof feature?.name === 'string').map((feature) => ({ name: feature.name, type: String(feature.type) }))
    : [];
};

/**
 * What dflow knows about the training of a model: its job, the configuration and dataset it started with,
 * and its logs, which stay available here after dflow removes the training pod.
 */
export const TrainingTab = ({ scene, experiment }: { scene: MachineLearningListScene; experiment?: Experiment }) => {
  const styles = useStyles2(getModelViewStyles);
  const { trainingLogs } = scene.useState() as unknown as MachineLearningListSceneState;

  if (!experiment) {
    return null;
  }

  const active = isExperimentTrainingActive(experiment.status);
  const hasKeptLogs = Boolean(trainingLogs[experiment.experimentName]?.logs);
  const createdAtText = formatCreatedAt(experiment.createdAt);
  const statusReason = experiment.statusReason?.trim();

  return (
    <>
      <section className={styles.card}>
        <h4 className={styles.cardTitle}>Training job</h4>
        <dl className={styles.keyValues}>
          {experiment.status && (
            <>
              <dt>Status</dt>
              <dd>
                {trainingStatusBadge(experiment.status as Parameters<typeof trainingStatusBadge>[0]).label}
                {statusReason && ` · ${statusReason}`}
              </dd>
            </>
          )}
          {createdAtText && (
            <>
              <dt>Created</dt>
              <dd>{createdAtText}</dd>
            </>
          )}
          {experiment.csvFilename && (
            <>
              <dt>Dataset</dt>
              <dd>{experiment.csvFilename}</dd>
            </>
          )}
        </dl>
        {experiment.config && (
          <div className={styles.grid2}>
            <div>
              <p className={styles.cardHint}>Learns from</p>
              <FeatureChips features={configFeatures(experiment.config, 'input_features')} emptyText="No inputs." />
            </div>
            <div>
              <p className={styles.cardHint}>Predicts</p>
              <FeatureChips features={configFeatures(experiment.config, 'output_features')} emptyText="No outputs." />
            </div>
          </div>
        )}
        {experiment.config && <PreviewDocument title="Ludwig configuration" document={experiment.config} />}
      </section>

      <section className={styles.card}>
        <h4 className={styles.cardTitle}>Logs</h4>
        {active || hasKeptLogs ? (
          <TrainingLogsPanel
            key={experiment.experimentName}
            scene={scene}
            experimentName={experiment.experimentName}
            experimentStatus={experiment.status}
            reloadToken={experiment}
          />
        ) : (
          <span className={styles.muted}>
            Logs are not available: dflow deletes the training pod ~60 s after it ends and they were not received in this session.
          </span>
        )}
      </section>
    </>
  );
};
