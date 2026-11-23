import React from 'react';
import { useStyles2 } from '@grafana/ui';
import { PreviewDocument } from 'components/forms';
import type { Run } from 'services/mlServices';
import { FEATURE_TYPE_LABELS, FeatureType, TASK_DESCRIPTIONS } from '../form/trainingPayload';
import { formatMetric, groupMetrics, RunFeature, runFeatures, trainingSettings } from './ludwigRun';
import { getModelViewStyles } from './modelView.styles';
import { TrainingCurves } from './TrainingCurves';

const typeLabel = (type: string) => FEATURE_TYPE_LABELS[type as FeatureType] ?? type;

/** Columns of a version or of a training configuration, as chips "name · kind of data". */
export const FeatureChips = ({ features, emptyText }: { features: RunFeature[]; emptyText: string }) => {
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

/**
 * What the selected version learned and how: its inputs and outputs, the training settings and the
 * metrics, with everything MLflow logged available in raw form. The training in progress is followed in
 * the Training job tab.
 */
export const VersionTab = ({ run, experimentName }: { run: Run; experimentName?: string }) => {
  const styles = useStyles2(getModelViewStyles);

  const { inputs, outputs } = runFeatures(run);
  const settings = trainingSettings(run);
  const metricGroups = groupMetrics(run.metrics);

  return (
    <>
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
        <p className={styles.cardHint}>
          How well the version did on each part of the data, as of the last epoch. The validation and test results show how it works with new data.
        </p>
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

      {experimentName && <TrainingCurves run={run} experimentName={experimentName} />}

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
