import React, { useState } from 'react';
import { locationService } from '@grafana/runtime';
import { Alert, Button, Checkbox, Combobox, ComboboxOption, Field, IconButton, Input, RadioButtonGroup, useStyles2 } from '@grafana/ui';
import { PreviewDocument } from 'components/forms';
import { bentloyDeploymentLabel, bentloyModelName, bentloyService, type DeployedModel, type DeploymentLogs } from 'services/bentloyService';
import { mlUrls } from 'pages/machineLearning/pipelines/pipelineThing';
import { FEATURE_TYPE_LABELS, FeatureType } from '../form/trainingPayload';
import type { MachineLearningListScene, MachineLearningListSceneState } from './MachineLearningListScene';
import { LogsPanel, type LogsSnapshot } from './LogsPanel';
import { parsePrediction, RunFeature, runFeatures } from './ludwigRun';
import { versionNumber } from './modelLifecycle';
import { getModelViewStyles } from './modelView.styles';
import { describeTryInputProblems, emptyRow, findTryInputProblems, Row, typedValue } from './tryItInputs';
import { getOpenTwinsPermissions } from 'utils/utils.permissions';

const PLACEHOLDERS: Record<string, string> = { number: 'e.g. 21.5', category: 'e.g. warning', text: 'Some text', date: 'e.g. 2026-01-31' };

/** Value of one input, with the widget of its kind of data. */
const InputValue = ({ input, value, onChange }: { input: RunFeature; value: string; onChange: (value: string) => void }) =>
  input.type === 'binary' ? (
    <RadioButtonGroup options={[{ label: 'Yes', value: 'true' }, { label: 'No', value: 'false' }]} value={value} onChange={onChange} />
  ) : (
    <Input
      // Not type="number": the browser reports unparsable text as '', which would look like an empty input
      type="text"
      inputMode={input.type === 'number' ? 'decimal' : undefined}
      value={value}
      placeholder={PLACEHOLDERS[input.type] ?? ''}
      onChange={(e) => onChange(e.currentTarget.value)}
    />
  );

const formatValue = (value: unknown) => (typeof value === 'boolean' ? (value ? 'Yes' : 'No') : typeof value === 'number' ? String(Number(value.toPrecision(6))) : String(value));

/**
 * Live log of the pod serving a deployment, so a prediction can be run and watched at the same time. Render it
 * with `key={serviceName}`: the toggle and the polling belong to one deployment.
 */
const ServiceLogsPanel = ({ serviceName }: { serviceName: string }) => {
  const [meta, setMeta] = useState<Pick<DeploymentLogs, 'podName' | 'podPhase' | 'restartCount'>>();
  const [showPrevious, setShowPrevious] = useState(false);

  const fetchLogs = async (signal: AbortSignal): Promise<LogsSnapshot> => {
    const result = await bentloyService.getDeploymentLogs(serviceName, { previous: showPrevious }, signal);
    if (!signal.aborted) {
      setMeta({ podName: result.podName, podPhase: result.podPhase, restartCount: result.restartCount });
    }
    return { logs: result.logs, available: result.available, reason: result.reason };
  };

  const restarts = meta?.restartCount ?? 0;
  const metaText = [meta?.podName, restarts > 0 ? `${restarts} ${restarts === 1 ? 'restart' : 'restarts'}` : undefined].filter(Boolean).join(' · ');

  return (
    <LogsPanel
      // The other container is a new source: remount to request it at once and drop the lines of the current one
      key={String(showPrevious)}
      title={`Service logs${meta?.podPhase ? ` · ${meta.podPhase}` : ''}`}
      meta={metaText}
      actions={
        restarts > 0 || showPrevious ? (
          <Checkbox label="Previous container" value={showPrevious} onChange={(e) => setShowPrevious(e.currentTarget.checked)} />
        ) : undefined
      }
      fetchLogs={fetchLogs}
      // The previous container has ended: its log does not change
      active={!showPrevious}
      errorFallback="Could not load the service logs."
    />
  );
};

/**
 * Opens the new inference pipeline form. It needs no deployment: the pipeline picks its model there, so the
 * button is always available.
 */
export const UseInPipelineButton = ({
  children,
  size,
  deployment,
}: {
  children: React.ReactNode;
  size?: 'sm' | 'md';
  /** Deployment the pipeline form opens with as its deployed model; none leaves the field empty. */
  deployment?: DeployedModel;
}) =>
  // The button leads to the create-pipeline page, which Viewers cannot use
  getOpenTwinsPermissions().canEdit ? (
    <Button
      variant="secondary"
      fill="outline"
      size={size}
      icon="arrow-right"
      onClick={() => locationService.push(mlUrls.newPipeline(deployment && bentloyModelName(deployment)))}
    >
      {children}
    </Button>
  ) : null;

/**
 * Tries a deployment of the model: one row (or several) of input values, and the predicted value of
 * every output, with its confidence for classifications.
 */
export const TryItTab = ({ scene, deployments }: { scene: MachineLearningListScene; deployments: DeployedModel[] }) => {
  const styles = useStyles2(getModelViewStyles);
  const state = scene.useState() as unknown as MachineLearningListSceneState;
  const { runs, tryDeploymentId, inferring, inferenceResult, inferenceError } = state;
  const deployment = deployments.find((item) => item.id === tryDeploymentId);
  // The inputs come from the version the deployment serves, which may not be the one shown above
  const run = runs.find((item) => item.id === deployment?.runId);
  const inputs = run ? runFeatures(run).inputs : [];
  const [rowsByDeployment, setRowsByDeployment] = useState<Record<string, Row[]>>({});
  const rows = (deployment && rowsByDeployment[deployment.id]) || [emptyRow(inputs)];
  const setRows = (next: Row[]) => deployment && setRowsByDeployment((previous) => ({ ...previous, [deployment.id]: next }));
  const predictions = inferenceResult === undefined ? [] : parsePrediction(inferenceResult);
  const problems = findTryInputProblems(inputs, rows);
  const problemsText = describeTryInputProblems(problems, rows.length);

  if (deployments.length === 0) {
    return (
      <>
        <div className={styles.emptyState}>Deploy a version of this model to try its predictions.</div>
        <div>
          <UseInPipelineButton>Use it in an inference pipeline</UseInPipelineButton>
        </div>
      </>
    );
  }

  // Versions of one model share its name: tell them apart by version, and by service name when that is not enough
  const deploymentOptions: Array<ComboboxOption<string>> = deployments.map((item) => {
    const label = bentloyDeploymentLabel(item);
    const version = item.runId ? `Version ${versionNumber(runs, item.runId)}` : undefined;
    const isAmbiguous = deployments.some(
      (other) => other.id !== item.id && bentloyDeploymentLabel(other) === label && (other.runId ? `Version ${versionNumber(runs, other.runId)}` : undefined) === version
    );
    return { value: item.id, label, description: [version, isAmbiguous ? item.id : undefined].filter(Boolean).join(' · ') || undefined };
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (problems.length > 0) {
      return;
    }
    scene.predict(rows.map((row) => Object.fromEntries(inputs.map((input) => [input.name, typedValue(input.type, row[input.name] ?? '')]))));
  };

  return (
    <>
      <section className={styles.card}>
        <Field noMargin label="Deployment" description="The deployment answers with the version it serves.">
          <Combobox options={deploymentOptions} value={tryDeploymentId ?? null} placeholder="Choose a deployment" onChange={(option) => scene.selectTryDeployment(option.value)} />
        </Field>
        {/* The card is a flex column with a gap, which separates the logs from the selector */}
        {deployment && <ServiceLogsPanel key={deployment.id} serviceName={deployment.id} />}
      </section>

      {deployment && (
        <form onSubmit={submit} className={styles.card}>
          <h4 className={styles.cardTitle}>Input values</h4>
          {inputs.length === 0 ? (
            <div className={styles.emptyState}>The inputs of the version this deployment serves are not known.</div>
          ) : (
            rows.map((row, rowIndex) => (
              <div key={rowIndex} className={styles.card}>
                {rows.length > 1 && (
                  <div className={styles.cardHeader}>
                    <span className={styles.muted}>Row {rowIndex + 1}</span>
                    <IconButton
                      style={{ marginLeft: 'auto' }}
                      name="times"
                      aria-label={`Remove row ${rowIndex + 1}`}
                      tooltip="Remove row"
                      onClick={() => setRows(rows.filter((_, index) => index !== rowIndex))}
                    />
                  </div>
                )}
                <div className={styles.grid2}>
                  {inputs.map((input) => {
                    const isInvalid = problems.some((problem) => problem.rowIndex === rowIndex && problem.inputName === input.name && problem.kind === 'invalid');
                    return (
                      <Field
                        key={input.name}
                        noMargin
                        label={input.name}
                        description={FEATURE_TYPE_LABELS[input.type as FeatureType] ?? input.type}
                        invalid={isInvalid}
                        error={isInvalid ? 'Must be a number' : undefined}
                      >
                        <InputValue
                          input={input}
                          value={row[input.name] ?? ''}
                          onChange={(value) => setRows(rows.map((item, index) => (index === rowIndex ? { ...item, [input.name]: value } : item)))}
                        />
                      </Field>
                    );
                  })}
                </div>
              </div>
            ))
          )}
          <div className={styles.row}>
            <Button variant="secondary" fill="text" size="sm" icon="plus" disabled={inputs.length === 0} onClick={() => setRows([...rows, emptyRow(inputs)])}>
              Add row
            </Button>
            {/* Text rather than a tooltip: disabled buttons do not fire the events that show tooltips */}
            {problemsText && <span className={styles.muted} style={{ marginLeft: 'auto' }}>{problemsText}</span>}
            <Button type="submit" icon={inferring ? 'spinner' : 'play'} disabled={inferring || inputs.length === 0 || problems.length > 0} style={problemsText ? undefined : { marginLeft: 'auto' }}>
              {rows.length > 1 ? `Predict ${rows.length} rows` : 'Predict'}
            </Button>
          </div>
        </form>
      )}

      {inferenceError && <Alert severity="error" title="The prediction failed">{inferenceError}</Alert>}

      {inferenceResult !== undefined && !inferenceError && (
        <section className={styles.card}>
          <h4 className={styles.cardTitle}>Prediction</h4>
          {predictions.length === 0 && <span className={styles.muted}>The answer has no predictions the view can read; see the full answer below.</span>}
          {predictions.map((outputs, rowIndex) => (
            <div key={rowIndex} className={styles.grid2}>
              {predictions.length > 1 && <span className={styles.muted}>Row {rowIndex + 1}</span>}
              {outputs.map((prediction) => (
                <div key={prediction.output} className={styles.card}>
                  <span className={styles.muted}>{prediction.output}</span>
                  <span className={styles.modelName}>{formatValue(prediction.value)}</span>
                  {prediction.confidence !== undefined && (
                    <>
                      <span className={styles.muted}>Confidence {Math.round(prediction.confidence * 100)}%</span>
                      <div className={styles.confidenceBar}>
                        <div style={{ width: `${Math.round(prediction.confidence * 100)}%` }} />
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          ))}
          <PreviewDocument title="Full answer" document={inferenceResult} />
        </section>
      )}

      <div>
        <UseInPipelineButton deployment={deployment}>Use it in an inference pipeline</UseInPipelineButton>
      </div>
    </>
  );
};
