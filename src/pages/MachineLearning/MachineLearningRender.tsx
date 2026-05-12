import React from 'react';
import { SceneComponentProps } from '@grafana/scenes';
import { useStyles2, Button, Combobox, TextArea, Field, FieldSet, Input } from '@grafana/ui';
import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { MachineLearningScene } from './MachineLearningScene';

// Styles for the component using Grafana's theme engine
const getStyles = (theme: GrafanaTheme2) => ({
  wrapper: css`
    padding: ${theme.spacing(2)};
    background: ${theme.colors.background.secondary};
    border-radius: ${theme.shape.radius.default};
  `,
  header: css`
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: ${theme.spacing(3)};
  `,
  statusConnected: css`
    color: ${theme.colors.success.text};
    font-weight: bold;
  `,
  statusDisconnected: css`
    color: ${theme.colors.error.text};
    font-weight: bold;
  `,
  resultBox: css`
    margin-top: ${theme.spacing(2)};
    padding: ${theme.spacing(2)};
    background: ${theme.colors.background.primary};
    border: 1px solid ${theme.colors.border.weak};
    border-radius: ${theme.shape.radius.default};
    color: ${theme.colors.success.text};
    font-family: monospace;
    white-space: pre-wrap;
    min-height: 80px;
  `,
  deployGrid: css`
    display: flex;
    gap: ${theme.spacing(3)};
    margin-bottom: ${theme.spacing(2)};
  `,
  deployCard: css`
    flex: 1;
    padding: ${theme.spacing(2)};
    background: ${theme.colors.background.primary};
    border: 1px solid ${theme.colors.border.weak};
    border-radius: ${theme.shape.radius.default};
  `,
  sectionSeparator: css`
    margin-top: ${theme.spacing(4)};
    margin-bottom: ${theme.spacing(4)};
    border-top: 2px dashed ${theme.colors.border.weak};
  `,
});

export function MachineLearningRender({ model }: SceneComponentProps<MachineLearningScene>) {
  const state = model.useState();
  const styles = useStyles2(getStyles);

  // Format available models for the Grafana Combobox component
  const modelOptions = state.availableModels.map((m) => ({ label: m, value: m }));

  return (
    <div className={styles.wrapper}>
      {/* -------------------------------------------------------- */}
      {/* HEADER SECTION                                           */}
      {/* -------------------------------------------------------- */}
      <div className={styles.header}>
        <h2>AI Intelligence Panel</h2>
        <div className={state.apiStatus === 'connected' ? styles.statusConnected : styles.statusDisconnected}>
          ● API: {state.apiStatus.toUpperCase()}
        </div>
      </div>

      {/* -------------------------------------------------------- */}
      {/* SECTION 1: MODEL PREDICTION                              */}
      {/* -------------------------------------------------------- */}
      <FieldSet label="1. Run Predictions">
        <Field>
          <Button onClick={model.fetchModels} variant="secondary" icon="sync" disabled={state.isRunningModel}>
            Refresh Models
          </Button>
        </Field>

        <Field label="Select Model" description="Choose an available machine learning model">
          <Combobox
            options={modelOptions}
            value={state.selectedModel}
            // Safely extract the string value whether Grafana passes an object or a string
            onChange={(v) => model.onModelChange(typeof v === 'string' ? v : v?.value || '')}
            placeholder="No models loaded"
            loading={state.isRunningModel}
          />
        </Field>

        <Field label="Input Data (JSON)" description="Provide the required features within a JSON object">
          <TextArea value={state.inputData} onChange={(e) => model.onInputChange(e.currentTarget.value)} rows={5} />
        </Field>

        <Button
          onClick={model.executePredict}
          variant="primary"
          size="lg"
          disabled={!state.selectedModel || state.isRunningModel}
        >
          {state.isRunningModel ? 'Processing...' : 'Run Prediction'}
        </Button>

        <div className={styles.resultBox}>
          <strong>Prediction Result:</strong>
          <br />
          <br />
          {state.predictionResult || 'Waiting for execution...'}
        </div>
      </FieldSet>

      {/* Visual Separator */}
      <div className={styles.sectionSeparator} />

      {/* -------------------------------------------------------- */}
      {/* SECTION 2: MODEL DEPLOYMENT & MANAGEMENT                 */}
      {/* -------------------------------------------------------- */}
      <FieldSet label="2. Model Deployment & Management">
        <div className={styles.deployGrid}>
          {/* Left Card: Deploy New Model */}
          <div className={styles.deployCard}>
            <h4>Deploy New Model</h4>
            <Field label="Model Name" description="Exact name of the model to deploy">
              <Input
                value={state.deployModelName}
                onChange={(e) => model.onDeployModelNameChange(e.currentTarget.value)}
                placeholder="e.g. tiny_demo_model"
              />
            </Field>
            <Field label="Version" description="Leave as 'latest' or specify a version string">
              <Input
                value={state.deployVersion}
                onChange={(e) => model.onDeployVersionChange(e.currentTarget.value)}
                placeholder="latest"
              />
            </Field>
            <Button
              onClick={model.deployModel}
              variant="primary"
              disabled={!state.deployModelName || state.isDeployingModel}
            >
              {state.isDeployingModel ? 'Deploying...' : 'Deploy Model'}
            </Button>
          </div>

          {/* Right Card: Check Deployment Status */}
          <div className={styles.deployCard}>
            <h4>Check Operation Status</h4>
            <Field label="Operation ID" description="Paste the operation ID received after deployment">
              <Input
                value={state.operationId}
                onChange={(e) => model.onOperationIdChange(e.currentTarget.value)}
                placeholder="e.g. op-12345abc"
              />
            </Field>
            <Button
              onClick={model.checkDeployStatus}
              variant="secondary"
              disabled={!state.operationId || state.isDeployingModel}
            >
              {state.isDeployingModel ? 'Checking...' : 'Check Status'}
            </Button>
          </div>
        </div>

        {/* Result Box for Deployments */}
        <div className={styles.resultBox}>
          <strong>Deployment / Status Result:</strong>
          <br />
          <br />
          {state.deployResult || 'Awaiting deployment operation...'}
        </div>
      </FieldSet>
      {/* Visual Separator */}
      <div className={styles.sectionSeparator} />

      {/* -------------------------------------------------------- */}
      {/* SECTION 3: BATCH PREDICTIONS                             */}
      {/* -------------------------------------------------------- */}
      <FieldSet label="3. Batch Predictions">
        <Field
          label="Batch Input Data (JSON)"
          description="Provide a valid JSON containing the 'requests' array with multiple predictions."
        >
          <TextArea
            value={state.batchInputData}
            onChange={(e) => model.onBatchInputChange(e.currentTarget.value)}
            rows={8}
          />
        </Field>

        <Button
          onClick={model.executeBatchPredict}
          variant="primary"
          size="lg"
          disabled={state.isBatchPredicting || !state.batchInputData}
        >
          {state.isBatchPredicting ? 'Processing Batch...' : 'Run Batch Prediction'}
        </Button>

        {/* Result Box for Batch Predictions */}
        <div className={styles.resultBox}>
          <strong>Batch Execution Result:</strong>
          <br />
          <br />
          {state.batchPredictionResult || 'Waiting for batch execution...'}
        </div>
      </FieldSet>
    </div>
  );
}
