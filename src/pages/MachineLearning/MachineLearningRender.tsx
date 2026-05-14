import React from 'react';
import { SceneComponentProps } from '@grafana/scenes';
import { useStyles2, Button, Combobox, TextArea, Field, Input, InlineSwitch, Badge, Icon } from '@grafana/ui';
import { MachineLearningScene } from './MachineLearningScene';
import { getStyles } from './machineLearningStyles';

export function MachineLearningRender({ model }: SceneComponentProps<MachineLearningScene>) {
  const state = model.useState();
  const styles = useStyles2(getStyles);

  const modelOptions = state.availableModels.map((m) => ({ label: m, value: m }));

const renderPrettyPrediction = (obj: any) => {
  if (!obj) {
    return <div style={{ color: 'gray', fontSize: '16px' }}>Results will appear here.</div>;
  }

  if (obj.results && Array.isArray(obj.results)) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '14px' }}>
        {obj.results.map((item: any, index: number) => {
          if (typeof item === 'object') {
            return (
              <div
                key={index}
                style={{
                  background: 'rgba(128, 128, 128, 0.1)',
                  padding: '10px 15px',
                  borderRadius: '4px',
                  borderLeft: '4px solid #3274d9',
                }}
              >
                <div style={{ color: 'gray', fontSize: '12px', marginBottom: '6px' }}>
                  <strong>Row {index + 1}</strong>
                </div>

                {Object.entries(item).map(([k, v]) => (
                  <div key={k} style={{ marginBottom: '4px', fontSize: '15px' }}>
                    <span style={{ color: 'gray', marginRight: '6px' }}>{k}:</span>
                    <span style={{ fontWeight: 'bold' }}>{Array.isArray(v) ? v.join(', ') : String(v)}</span>
                  </div>
                ))}
              </div>
            );
          }

          return (
            <div
              key={index}
              style={{
                background: 'rgba(128, 128, 128, 0.1)',
                padding: '6px 12px',
                borderRadius: '4px',
                borderLeft: '3px solid #3274d9',
              }}
            >
              <strong>Row {index + 1}:</strong> {String(item)}
            </div>
          );
        })}
      </div>
    );
  }

  if (typeof obj === 'object' && !Array.isArray(obj)) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {Object.entries(obj).map(([k, v]) => {
          // Detectamos cuál es el número importante para hacerlo más grande y azul
          const isPrediction = k.toLowerCase().includes('predict');

          return (
            <div
              key={k}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '12px 0',
                borderBottom: '1px solid rgba(128, 128, 128, 0.2)', // Una línea sutil para separar el modelo del resultado
              }}
            >
              <span style={{ fontSize: '16px', color: 'gray', textTransform: 'capitalize' }}>
                {k.replace(/_/g, ' ')}
              </span>
              <span
                style={{
                  fontSize: isPrediction ? '20px' : '18px',
                  fontWeight: isPrediction ? '900' : 'bold',
                  color: isPrediction ? '#5794f2' : 'inherit',
                }}
              >
                {Array.isArray(v) ? v.join(', ') : String(v)}
              </span>
            </div>
          );
        })}
      </div>
    );
  }
  return (
    <div style={{ fontSize: '18px', fontWeight: 'bold' }}>{Array.isArray(obj) ? obj.join(', ') : String(obj)}</div>
  );
};

  const renderPrettyDeployStatus = (obj: any) => {
    if (!obj) {return <div style={{ color: 'gray' }}>Waiting for an operation...</div>;}
    const status = obj.status || 'unknown';
    let badgeColor: 'green' | 'red' | 'blue' | 'orange' = 'blue';
    if (['success', 'completed'].includes(status.toLowerCase())) {badgeColor = 'green';}
    if (['failed', 'error'].includes(status.toLowerCase())) {badgeColor = 'red';}
    if (['pending', 'running'].includes(status.toLowerCase())) {badgeColor = 'orange';}

    return (
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '10px' }}>
          <strong>Status:</strong> <Badge text={status.toUpperCase()} color={badgeColor} />
        </div>
        <div>
          <strong>Step:</strong> {obj.step || 'N/A'}
        </div>
        <div>
          <strong>Operation ID:</strong> {obj.operation_id || 'N/A'}
        </div>
        <div>
          <strong>Model Name:</strong> {obj.model_name || 'N/A'}
        </div>
        <div>
          <strong>Model Version:</strong> {obj.model_version || 'N/A'}
        </div>
        <div>
          <strong>Namespace:</strong> {obj.namespace || 'N/A'}
        </div>
        {obj.error && (
          <div style={{ color: '#e02f44', marginTop: '10px' }}>
            <strong>Error:</strong> {obj.error}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={styles.wrapper}>
      {/* HEADER */}
      <div className={styles.topHeader}>
        <div>
          <h1 style={{ margin: 0, fontSize: '28px' }}>AI Intelligence Panel</h1>
          <span style={{ color: 'gray' }}>Simplified Machine Learning Interface</span>
        </div>
        <div className={styles.statusBadge}>
          <Icon
            name={state.apiStatus === 'connected' ? 'link' : 'link-broken'}
            color={state.apiStatus === 'connected' ? 'green' : 'red'}
          />
          <span style={{ color: state.apiStatus === 'connected' ? '#3274d9' : '#e02f44' }}>
            {state.apiStatus === 'connected' ? 'SYSTEM ONLINE' : 'SYSTEM OFFLINE'}
          </span>
        </div>
      </div>

      {/* MODEL SELECTION (Shared) */}
      <div className={styles.sectionContainer}>
        <div className={styles.sectionHeader}>
          <Icon name="apps" size="xl" /> Active AI Model
        </div>
        <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-end', marginTop: '15px' }}>
          <div style={{ flex: 1 }}>
            <Field label="Choose the AI to use for predictions">
              <Combobox
                options={modelOptions}
                value={state.selectedModel}
                onChange={(v) => model.onModelChange(typeof v === 'string' ? v : v?.value || '')}
                loading={state.isRunningModel}
              />
            </Field>
          </div>
          <Button
            onClick={model.fetchModels}
            variant="secondary"
            icon="sync"
            disabled={state.isRunningModel}
            style={{ marginBottom: '16px' }}
          >
            Scan Network
          </Button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
        {/* SINGLE PREDICTION */}
        <div className={styles.sectionContainer}>
          <div className={styles.sectionHeader}>
            <Icon name="bolt" size="xl" /> Single Prediction
          </div>
          <p style={{ color: 'gray', fontSize: '13px' }}>Ask the AI one question at a time.</p>

          <Field label="Input Data" description="Enter numbers separated by commas (e.g. 1.5, 2.0, 3.1)">
            <Input
              value={state.inputData}
              onChange={(e) => model.onInputChange(e.currentTarget.value)}
              placeholder="1.0, 2.0, 3.0"
            />
          </Field>

          <Button
            onClick={model.executePredict}
            variant="primary"
            disabled={!state.selectedModel || state.isRunningModel}
          >
            {state.isRunningModel ? 'Thinking...' : 'Predict Now'}
          </Button>

          <div className={styles.flexRow} style={{ marginTop: '20px' }}>
            <strong style={{ color: '#3274d9' }}>Result</strong>
            <InlineSwitch label="Dev Logs" value={state.showRawLogsPredict} onChange={model.onToggleLogsPredict} />
          </div>
          {state.showRawLogsPredict ? (
            <div className={styles.rawLogBox}>{state.predictionResult}</div>
          ) : (
            <div className={styles.prettyBox}>{renderPrettyPrediction(state.predictResponseObj)}</div>
          )}
        </div>

        {/* BATCH PREDICTION */}
        <div className={styles.sectionContainer}>
          <div className={styles.sectionHeader}>
            <Icon name="layers-alt" size="xl" /> Batch Prediction
          </div>
          <p style={{ color: 'gray', fontSize: '13px' }}>Process multiple lines of data at once.</p>

          <Field label="Data List" description="Enter one set of numbers per line.">
            <TextArea
              value={state.batchInputData}
              onChange={(e) => model.onBatchInputChange(e.currentTarget.value)}
              rows={4}
              placeholder="1.0, 2.0&#10;3.0, 4.0"
            />
          </Field>

          <Button
            onClick={model.executeBatchPredict}
            variant="primary"
            disabled={!state.selectedModel || state.isBatchPredicting}
          >
            {state.isBatchPredicting ? 'Processing List...' : 'Process Batch'}
          </Button>

          <div className={styles.flexRow} style={{ marginTop: '20px' }}>
            <strong style={{ color: '#3274d9' }}>Batch Results</strong>
            <InlineSwitch label="Dev Logs" value={state.showRawLogsBatch} onChange={model.onToggleLogsBatch} />
          </div>
          {state.showRawLogsBatch ? (
            <div className={styles.rawLogBox}>{state.batchPredictionResult}</div>
          ) : (
            <div className={styles.prettyBox}>{renderPrettyPrediction(state.batchPredictObj)}</div>
          )}
        </div>
      </div>

      {/* DEPLOYMENTS */}
      <div className={styles.sectionContainer} style={{ marginTop: '24px' }}>
        <div className={styles.sectionHeader}>
          <Icon name="database" size="xl" /> Infrastructure & Deployments
        </div>
        <p style={{ color: 'gray', fontSize: '13px', marginBottom: '20px' }}>
          Launch new models to the server or check their status.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
          <div style={{ padding: '15px', border: '1px solid #444', borderRadius: '4px' }}>
            <h4>Launch Model</h4>
            <Field label="Model Name">
              <Input
                value={state.deployModelName}
                onChange={(e) => model.onDeployModelNameChange(e.currentTarget.value)}
              />
            </Field>
            <Button onClick={model.deployModel} variant="primary" icon="rocket" disabled={state.isDeployingModel}>
              {state.isDeployingModel ? 'Starting...' : 'Launch'}
            </Button>
          </div>

          <div style={{ padding: '15px', border: '1px solid #444', borderRadius: '4px' }}>
            <h4>Check Status</h4>
            <Field label="Operation ID">
              <Input value={state.operationId} onChange={(e) => model.onOperationIdChange(e.currentTarget.value)} />
            </Field>
            <Button
              onClick={model.checkDeployStatus}
              variant="secondary"
              icon="search"
              disabled={state.isDeployingModel}
            >
              {state.isDeployingModel ? 'Checking...' : 'Check Status'}
            </Button>
          </div>
        </div>

        <div className={styles.flexRow} style={{ marginTop: '20px' }}>
          <strong style={{ color: '#3274d9' }}>Server Report</strong>
          <InlineSwitch label="Dev Logs" value={state.showRawLogsDeploy} onChange={model.onToggleLogsDeploy} />
        </div>
        {state.showRawLogsDeploy ? (
          <div className={styles.rawLogBox}>{state.deployResult}</div>
        ) : (
          <div className={styles.prettyBox}>{renderPrettyDeployStatus(state.deployResponseObj)}</div>
        )}
      </div>
    </div>
  );
}
