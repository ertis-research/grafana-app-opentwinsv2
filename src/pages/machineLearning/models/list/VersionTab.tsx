import React from 'react';
import { useStyles2 } from '@grafana/ui';
import { PreviewDocument } from 'components/forms';
import type { Experiment, Run } from 'services/mlServices';
import { FEATURE_TYPE_LABELS, FeatureType, TASK_DESCRIPTIONS } from '../form/trainingPayload';
import { formatMetric, groupMetrics, parseLoggedValue, RunFeature, runFeatures, trainingSettings } from './ludwigRun';
import { getModelViewStyles } from './modelView.styles';
import { isExperimentTrainingActive } from './modelLifecycle';
import { TrainingLogsPanel } from './TrainingLogsPanel';

const typeLabel = (type: string) => FEATURE_TYPE_LABELS[type as FeatureType] ?? type;

/** Columns of a version, as chips "name · kind of data". */
const FeatureChips = ({ features, emptyText }: { features: RunFeature[]; emptyText: string }) => {
  const styles = useStyles2(getModelViewStyles);
  if (features.length === 0) {
    return <span className={styles.muted}>{emptyText}</span>;
  }
  return (
    <div className={styles.chips}>
      {features.map((feature) => (
        <span key={feature.name} className={styles.chip}>
          <span className={styles.chipName}>{feature.name}</span>
          <span className={styles.chipType}>{typeLabel(feature.type)}</span>
        </span>
      ))}
    </div>
  );
};

/** Features of a Ludwig configuration, e.g. the one a training was started with. */
const configFeatures = (config: Record<string, any> | undefined, key: string): RunFeature[] => {
  const features = parseLoggedValue(config?.[key]);
  return Array.isArray(features)
    ? features.filter((feature) => typeof feature?.name === 'string').map((feature) => ({ name: feature.name, type: String(feature.type) }))
    : [];
};

/**
 * What the selected version learned and how: its inputs and outputs, the training settings and the
 * metrics, with everything MLflow logged available in raw form. Without versions yet, the configuration
 * the training was started with.
 */
export const VersionTab = ({ run, experiment }: { run?: Run; experiment?: Experiment }) => {
  const styles = useStyles2(getModelViewStyles);

  if (!run) {
    const inputs = configFeatures(experiment?.config, 'input_features');
    const outputs = configFeatures(experiment?.config, 'output_features');
    return (
      <>
        <div className={styles.emptyState}>This model has no trained version yet. It appears here when its first training finishes.</div>
        {experiment?.config && (
          <section className={styles.card}>
            <h4 className={styles.cardTitle}>Training in progress</h4>
            {experiment.csvFilename && <p className={styles.cardHint}>Data: {experiment.csvFilename}</p>}
            <div className={styles.grid2}>
              <div>
                <p className={styles.cardHint}>Learns from</p>
                <FeatureChips features={inputs} emptyText="No inputs." />
              </div>
              <div>
                <p className={styles.cardHint}>Predicts</p>
                <FeatureChips features={outputs} emptyText="No outputs." />
              </div>
            </div>
            <PreviewDocument title="Ludwig configuration" document={experiment.config} />
            <TrainingLogsPanel key={experiment.experimentName} experimentName={experiment.experimentName} experimentStatus={experiment.status} reloadToken={experiment} />
          </section>
        )}
      </>
    );
  }

  const { inputs, outputs } = runFeatures(run);
  const settings = trainingSettings(run);
  const metricGroups = groupMetrics(run.metrics);

  return (
    <>
      {/* MLflow only registers a version when its training ends, so a new training has no run to show yet */}
      {experiment && isExperimentTrainingActive(experiment.status) && (
        <section className={styles.card}>
          <h4 className={styles.cardTitle}>New training in progress</h4>
          <p className={styles.cardHint}>The new version appears in the version selector when its training finishes.</p>
          <TrainingLogsPanel key={experiment.experimentName} experimentName={experiment.experimentName} experimentStatus={experiment.status} reloadToken={experiment} />
        </section>
      )}
      <div className={styles.grid2}>
        <section className={styles.card}>
          <h4 className={styles.cardTitle}>Learns from</h4>
          <p className={styles.cardHint}>
            The input columns. Once deployed, they are the model inputs that inference pipelines feed with Thing properties.
          </p>
          <FeatureChips features={inputs} emptyText="MLflow did not log the inputs of this version." />
        </section>
        <section className={styles.card}>
          <h4 className={styles.cardTitle}>Predicts</h4>
          <FeatureChips features={outputs} emptyText="MLflow did not log the outputs of this version." />
          {outputs.map((output) => {
            const task = TASK_DESCRIPTIONS[output.type as FeatureType];
            return task ? (
              <p key={output.name} className={styles.cardHint}>
                <span className={styles.mono}>{output.name}</span>: the model learned to {task}.
              </p>
            ) : null;
          })}
        </section>
      </div>

      <section className={styles.card}>
        <h4 className={styles.cardTitle}>Training</h4>
        {settings.length === 0 ? (
          <span className={styles.muted}>MLflow did not log the training settings of this version.</span>
        ) : (
          <dl className={styles.keyValues}>
            {settings.map((setting) => (
              <React.Fragment key={setting.label}>
                <dt>{setting.label}</dt>
                <dd>{setting.value}</dd>
              </React.Fragment>
            ))}
          </dl>
        )}
      </section>

      <section className={styles.card}>
        <h4 className={styles.cardTitle}>Metrics</h4>
        <p className={styles.cardHint}>How well the version did on each part of the data. The validation and test results show how it works with new data.</p>
        {metricGroups.length === 0 ? (
          <span className={styles.muted}>No metrics were logged.</span>
        ) : (
          <div className={styles.grid2}>
            {metricGroups.map((group) => (
              <table key={group.split} className={styles.table}>
                <thead>
                  <tr>
                    <th>{group.split}</th>
                    <th>Value</th>
                  </tr>
                </thead>
                <tbody>
                  {group.metrics.map((metric) => (
                    <tr key={metric.name}>
                      <td>{metric.name}</td>
                      <td>{formatMetric(metric.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
          </div>
        )}
      </section>

      <section className={styles.card}>
        <h4 className={styles.cardTitle}>Details</h4>
        <dl className={styles.keyValues}>
          <dt>Version ID</dt>
          <dd>{run.id}</dd>
          {run.uri && (
            <>
              <dt>Artifacts</dt>
              <dd>{run.uri}</dd>
            </>
          )}
        </dl>
        <PreviewDocument title="All parameters" document={run.params} />
        <PreviewDocument title="Tags" document={run.tags} />
      </section>
    </>
  );
};
