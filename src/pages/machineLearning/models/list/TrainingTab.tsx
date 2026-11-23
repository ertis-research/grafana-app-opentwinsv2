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

/** kMLOps does not document the unit of `createdAt`; values below 1e11 are seconds, larger ones milliseconds. */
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
 * Describes how the dataset was split. Ludwig splits randomly 70/20/10 unless `preprocessing.split`
 * is configured, so only an explicit setting is read from the config.
 */
const describeDataSplit = (config: Record<string, any> | undefined): string => {
  const preprocessing = parseLoggedValue(config?.preprocessing) as Record<string, unknown> | null | undefined;
  const parsedSplit = parseLoggedValue(preprocessing?.split);
  if (!parsedSplit || typeof parsedSplit !== 'object') {
    return 'The data was split randomly: 70% training, 20% validation, 10% test.';
  }
  const split = parsedSplit as { type?: unknown; probabilities?: unknown };
  const details: string[] = [];
  if (typeof split.type === 'string') {
    details.push(`type ${split.type}`);
  }
  if (Array.isArray(split.probabilities)) {
    details.push(`probabilities ${split.probabilities.join(' / ')} (training / validation / test)`);
  }
  return `The data was split as defined in the configuration${details.length ? ` (${details.join(', ')})` : ''}.`;
};

/**
 * What kMLOps knows about the training of a model: its job, the configuration and dataset it started with,
 * and its logs, which stay available here after kMLOps removes the training pod.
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
        {experiment.config && <p className={styles.cardHint}>{describeDataSplit(experiment.config)}</p>}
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
            Logs are not available: kMLOps deletes the training pod ~60 s after it ends and they were not received in this session.
          </span>
        )}
      </section>
    </>
  );
};
