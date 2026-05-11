import React from 'react';
import { SceneComponentProps } from '@grafana/scenes';
import { useStyles2, Button, Combobox, TextArea, Field, FieldSet } from '@grafana/ui';
import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { MachineLearningScene } from './MachineLearningScene';

// Styles for the component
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
    margin-top: ${theme.spacing(3)};
    padding: ${theme.spacing(2)};
    background: ${theme.colors.background.primary};
    border: 1px solid ${theme.colors.border.weak};
    border-radius: ${theme.shape.radius.default};
    color: ${theme.colors.success.text};
    font-family: monospace;
    white-space: pre-wrap;
  `,
});

export function MachineLearningRender({ model }: SceneComponentProps<MachineLearningScene>) {
  const state = model.useState();
  const styles = useStyles2(getStyles);

  // Format available models for the Grafana Select component
  const modelOptions = state.availableModels.map((m) => ({ label: m, value: m }));

  return (
    <div className={styles.wrapper}>
      {/* Header with Connection Status */}
      <div className={styles.header}>
        <h2>AI Intelligence Panel</h2>
        <div className={state.apiStatus === 'connected' ? styles.statusConnected : styles.statusDisconnected}>
          ● API: {state.apiStatus.toUpperCase()}
        </div>
      </div>

      <FieldSet label="Model Configuration">
        {/* Refresh Models Button */}
        <Field>
          <Button onClick={model.fetchModels} variant="secondary" icon="sync" disabled={state.isRunningModel}>
            Refresh Models
          </Button>
        </Field>

        {/* Model Selector */}
        <Field label="Select Model" description="Choose an available machine learning model">
          <Combobox
            options={modelOptions}
            value={state.selectedModel}
            // 👇 Cambiamos (v) => model.onModelChange(v.value!) por esto:
            onChange={(v) => model.onModelChange(typeof v === 'string' ? v : v?.value || '')}
            placeholder="No models loaded"
          />
        </Field>

        {/* Input Data Box */}
        <Field label="Input Data (JSON)" description="Provide the required features for the prediction">
          <TextArea value={state.inputData} onChange={(e) => model.onInputChange(e.currentTarget.value)} rows={5} />
        </Field>

        {/* Execute Prediction Button */}
        <Button
          onClick={model.executePredict}
          variant="primary"
          size="lg"
          disabled={!state.selectedModel || state.isRunningModel}
        >
          {state.isRunningModel ? 'Processing...' : 'Run Prediction'}
        </Button>
      </FieldSet>

      {/* Results Display */}
      <div className={styles.resultBox}>
        <strong>Execution Result:</strong>
        <br />
        <br />
        {state.predictionResult || 'Waiting for execution...'}
      </div>
    </div>
  );
}
