import React from 'react';
import { SceneComponentProps } from '@grafana/scenes';
import { useStyles2, Button, Combobox, TextArea, Field, Input, InlineSwitch, Badge, Icon } from '@grafana/ui';
import { MachineLearningScene } from './MachineLearningScene';
import { Experiment } from './machineLearningTypes';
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
            const isPrediction = k.toLowerCase().includes('predict');

            return (
              <div
                key={k}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '12px 0',
                  borderBottom: '1px solid rgba(128, 128, 128, 0.2)',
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
    if (!obj) {
      return <div style={{ color: 'gray' }}>Waiting for an operation...</div>;
    }
    const status = obj.status || 'unknown';
    let badgeColor: 'green' | 'red' | 'blue' | 'orange' = 'blue';
    if (['success', 'completed'].includes(status.toLowerCase())) {
      badgeColor = 'green';
    }
    if (['failed', 'error'].includes(status.toLowerCase())) {
      badgeColor = 'red';
    }
    if (['pending', 'running'].includes(status.toLowerCase())) {
      badgeColor = 'orange';
    }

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

  const renderPrettyTrainStatus = (obj: any) => {
    if (!obj) {
      return null;
    }

    const status = obj.details?.status || 'unknown';
    const expId = obj.experiment_id || 'N/A';
    const message = obj.message || 'N/A';

    let badgeColor: 'green' | 'red' | 'blue' | 'orange' = 'blue';
    if (['success', 'completed'].includes(status.toLowerCase())) {badgeColor = 'green';}
    if (['failed', 'error'].includes(status.toLowerCase())) {badgeColor = 'red';}
    if (['pending', 'running', 'pending_training'].includes(status.toLowerCase())) {badgeColor = 'orange';}

    return (
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '10px' }}>
          <strong>Status:</strong> <Badge text={status.toUpperCase()} color={badgeColor} />
        </div>
        <div>
          <strong>Message:</strong> {message}
        </div>
        <div>
          <strong>Experiment ID:</strong> {expId}
        </div>
        {obj.details && (
          <>
            <div>
              <strong>Model Output:</strong> {obj.details.model_name || 'N/A'}
            </div>
            <div>
              <strong>Architecture:</strong> {obj.details.model || 'N/A'}
            </div>
            <div>
              <strong>Dataset:</strong> {obj.details.csv_filename || 'N/A'}
            </div>
          </>
        )}
      </div>
    );
  };

  const renderDetailsPanel = () => {
    if (!state.selectedExperimentName) {
      return null;
    }

    if (state.isLoadingRuns) {
      return (
        <div className={styles.sectionContainer} style={{ marginTop: '24px', textAlign: 'center', padding: '40px' }}>
          <Icon name="sync" className="fa-spin" size="xl" />
          <h3 style={{ marginTop: '15px' }}>Loading detailed analysis for &quot;{state.selectedExperimentName}&quot;...</h3>
        </div>
      );
    }

    if (state.selectedExperimentRuns.length === 0) {
      return (
        <div className={styles.sectionContainer} style={{ marginTop: '24px', textAlign: 'center', padding: '40px' }}>
          <Icon name="exclamation-triangle" size="xl" color="orange" />
          <h3 style={{ marginTop: '15px' }}>No MLflow data found for &quot;{state.selectedExperimentName}&quot;</h3>
          <p style={{ color: 'gray' }}>This experiment might still be training or hasn&apos;t logged metrics yet.</p>
        </div>
      );
    }

    const runs = [...state.selectedExperimentRuns];
    const getVal = (obj: any, keys: string[]) => {
      for (const k of keys) {
        if (obj[k] !== undefined && obj[k] !== '') {
          return obj[k];
        }
      }
      return null;
    };

    const getRunYear = (run: any) => {
      const ts = getVal(run, ['start_time', 'attribute.start_time']);
      if (!ts) {
        return null;
      }
      return new Date(Number(ts)).getFullYear();
    };

    const allYears = Array.from(
      new Set(state.selectedExperimentRuns.map(getRunYear).filter((y) => y !== null))
    ) as number[];
    allYears.sort((a, b) => b - a);

    const filteredRuns = runs.filter((r) => {
      const year = getRunYear(r);
      if (year === null) {
        return true;
      }

      if (state.filterStartYear && year < state.filterStartYear) {
        return false;
      }
      if (state.filterEndYear && year > state.filterEndYear) {
        return false;
      }
      if (state.hiddenYears.includes(year)) {
        return false;
      }

      return true;
    });

    filteredRuns.sort((a, b) => {
      const timeA = getVal(a, ['start_time', 'attribute.start_time']) || 0;
      const timeB = getVal(b, ['start_time', 'attribute.start_time']) || 0;
      return Number(timeB) - Number(timeA);
    });

    const selectedRunId = state.selectedRunId || (filteredRuns[0] ? getVal(filteredRuns[0], ['run_id', 'attribute.run_id']) : null);
    const selectedRun = filteredRuns.find((r) => getVal(r, ['run_id', 'attribute.run_id']) === selectedRunId) || filteredRuns[0];

    if (!selectedRun && filteredRuns.length === 0 && runs.length > 0) {
      return (
        <div className={styles.sectionContainer} style={{ marginTop: '32px', borderTop: '4px solid #5794f2', padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#5794f2' }}>
                <Icon name="chart-line" size="xl" />
                <h2 style={{ margin: 0 }}>Advanced Analysis: {state.selectedExperimentName}</h2>
              </div>
              <p style={{ color: 'gray', margin: '5px 0 0 34px' }}>Detailed metrics evolution and execution history from MLflow</p>
            </div>
            <Button variant="secondary" onClick={() => model.setState({ selectedExperimentName: null })} icon="times">
              Close Analysis
            </Button>
          </div>
          <div style={{ textAlign: 'center', padding: '40px', background: 'rgba(128,128,128,0.05)', borderRadius: '8px' }}>
            <Icon name="filter" size="xl" style={{ marginBottom: '15px', color: 'gray' }} />
            <h3>No runs match your filters</h3>
            <Button variant="primary" onClick={() => model.onResetFilters()} style={{ marginTop: '10px' }}>
              Reset Filters
            </Button>
          </div>
        </div>
      );
    }

    const metricKeys = selectedRun ? Object.keys(selectedRun).filter((k) => k.startsWith('metrics.') && selectedRun[k] !== '') : [];
    const paramKeys = selectedRun ? Object.keys(selectedRun).filter((k) => k.startsWith('params.') && selectedRun[k] !== '') : [];

    const renderLargeSparkline = (metricKey: string) => {
      const values = filteredRuns
        .map((r) => r[metricKey])
        .filter((v) => typeof v === 'number')
        .reverse();

      if (values.length < 2) {
        return <div style={{ height: '40px', background: 'rgba(128,128,128,0.05)', borderRadius: '4px' }} />;
      }

      const min = Math.min(...values);
      const max = Math.max(...values);
      const range = max - min || 1;
      const width = 200;
      const height = 40;

      const points = values
        .map((v, i) => {
          const x = (i / (values.length - 1)) * width;
          const y = height - ((v - min) / range) * height;
          return `${x},${y}`;
        })
        .join(' ');

      return (
        <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" style={{ overflow: 'visible' }}>
          <polyline points={points} fill="none" stroke="#5794f2" strokeWidth="2" strokeLinejoin="round" />
          <circle cx={width} cy={height - ((values[values.length - 1] - min) / range) * height} r="3" fill="#5794f2" />
        </svg>
      );
    };

    return (
      <div className={styles.sectionContainer} style={{ marginTop: '32px', borderTop: '4px solid #5794f2', padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#5794f2' }}>
              <Icon name="chart-line" size="xl" />
              <h2 style={{ margin: 0 }}>Advanced Analysis: {state.selectedExperimentName}</h2>
            </div>
            <p style={{ color: 'gray', margin: '5px 0 0 34px' }}>Detailed metrics evolution and execution history from MLflow</p>
          </div>
          <Button variant="secondary" onClick={() => model.setState({ selectedExperimentName: null })} icon="times">
            Close Analysis
          </Button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '32px' }}>
          {/* LEFT: METRICS GRID OR DETAILS */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Icon name={state.showEvolutionCharts ? 'chart-line' : 'info-circle'} />
                {state.showEvolutionCharts ? 'Metric Evolution (All Runs)' : `Details: Run #${selectedRunId?.substring(0, 8)}`}
              </h3>
              <div style={{ display: 'flex', gap: '8px' }}>
                <Button
                  variant={state.showEvolutionCharts ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => model.onToggleAnalysisView('evolution')}
                >
                  Evolution Charts
                </Button>
                <Button
                  variant={!state.showEvolutionCharts ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => model.onToggleAnalysisView('details')}
                >
                  Run Details
                </Button>
              </div>
            </div>

            {/* YEAR FILTERS UI */}
            <div
              style={{
                background: 'rgba(128,128,128,0.05)',
                padding: '15px',
                borderRadius: '8px',
                marginBottom: '20px',
                border: '1px solid rgba(128,128,128,0.1)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '12px', color: 'gray', fontWeight: 'bold' }}>RANGE:</span>
                  <div style={{ width: '100px' }}>
                    <Combobox
                      options={allYears.map((y) => ({ label: String(y), value: y }))}
                      value={state.filterStartYear || undefined}
                      onChange={(v) => {
                        const val = typeof v === 'object' && v !== null ? (v as any).value : v;
                        const num = parseInt(val, 10);
                        model.onSetFilterStartYear(isNaN(num) ? null : num);
                      }}
                      placeholder="From"
                    />
                  </div>
                  <span style={{ color: 'gray' }}>to</span>
                  <div style={{ width: '100px' }}>
                    <Combobox
                      options={allYears.map((y) => ({ label: String(y), value: y }))}
                      value={state.filterEndYear || undefined}
                      onChange={(v) => {
                        const val = typeof v === 'object' && v !== null ? (v as any).value : v;
                        const num = parseInt(val, 10);
                        model.onSetFilterEndYear(isNaN(num) ? null : num);
                      }}
                      placeholder="To"
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
                  <span style={{ fontSize: '12px', color: 'gray', fontWeight: 'bold' }}>TOGGLE YEARS:</span>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {allYears.map((y) => {
                      const isHidden = state.hiddenYears.includes(y);
                      return (
                        <Badge
                          key={y}
                          text={String(y)}
                          color={isHidden ? 'red' : 'blue'}
                          style={{ cursor: 'pointer', opacity: isHidden ? 0.5 : 1 }}
                          onClick={() => model.onToggleHiddenYear(y)}
                        />
                      );
                    })}
                  </div>
                </div>

                <Button variant="secondary" size="sm" onClick={() => model.onResetFilters()} icon="history">
                  Reset
                </Button>
              </div>
            </div>

            {state.showEvolutionCharts ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                {metricKeys.length > 0 ? (
                  metricKeys.map((k, i) => {
                    const name = k.replace('metrics.', '');
                    const value = selectedRun[k];
                    return (
                      <div key={i} style={{ background: 'rgba(128,128,128,0.08)', padding: '20px', borderRadius: '8px', border: '1px solid rgba(128,128,128,0.1)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px' }}>
                          <span style={{ fontSize: '14px', color: '#aaa', fontWeight: 'bold', textTransform: 'uppercase' }}>{name}</span>
                          <strong style={{ fontSize: '20px', color: '#fff' }}>
                            {typeof value === 'number' ? value.toFixed(6) : String(value)}
                          </strong>
                        </div>
                        {renderLargeSparkline(k)}
                      </div>
                    );
                  })
                ) : (
                  <div style={{ color: 'gray', fontStyle: 'italic', gridColumn: '1 / -1' }}>No metrics available for evolution charts.</div>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div style={{ background: 'rgba(128,128,128,0.08)', padding: '20px', borderRadius: '8px', border: '1px solid rgba(128,128,128,0.1)' }}>
                  <h4 style={{ color: '#5794f2', marginTop: 0, marginBottom: '15px' }}>Metrics</h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    {metricKeys.length > 0 ? (
                      metricKeys.map((k) => (
                        <div key={k} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(128,128,128,0.1)', paddingBottom: '6px' }}>
                          <span style={{ color: '#ccc' }}>{k.replace('metrics.', '')}</span>
                          <strong style={{ color: '#fff' }}>
                            {typeof selectedRun[k] === 'number' ? selectedRun[k].toFixed(6) : String(selectedRun[k])}
                          </strong>
                        </div>
                      ))
                    ) : (
                      <div style={{ color: 'gray', fontStyle: 'italic' }}>No metrics recorded for this run.</div>
                    )}
                  </div>
                </div>

                <div style={{ background: 'rgba(128,128,128,0.08)', padding: '20px', borderRadius: '8px', border: '1px solid rgba(128,128,128,0.1)' }}>
                  <h4 style={{ color: '#5794f2', marginTop: 0, marginBottom: '15px' }}>Parameters</h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    {paramKeys.length > 0 ? (
                      paramKeys.map((k) => (
                        <div key={k} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(128,128,128,0.1)', paddingBottom: '6px' }}>
                          <span style={{ color: '#ccc' }}>{k.replace('params.', '')}</span>
                          <strong style={{ color: '#fff', wordBreak: 'break-all', textAlign: 'right', marginLeft: '10px' }}>
                            {String(selectedRun[k])}
                          </strong>
                        </div>
                      ))
                    ) : (
                      <div style={{ color: 'gray', fontStyle: 'italic' }}>No parameters recorded for this run.</div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: HISTORY LIST */}
          <div style={{ background: 'rgba(0,0,0,0.2)', padding: '20px', borderRadius: '8px' }}>
            <h3 style={{ marginBottom: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Icon name="history" /> Execution Log
            </h3>
            <div style={{ maxHeight: '500px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {runs.map((run, i) => {
                const startTime = getVal(run, ['start_time', 'attribute.start_time']);
                const status = getVal(run, ['status', 'attribute.status']) || 'UNKNOWN';
                const runIdFull = getVal(run, ['run_id', 'attribute.run_id']) || 'N/A';
                const isSelected = selectedRunId === runIdFull;

                return (
                  <div
                    key={i}
                    onClick={() => model.onSelectRun(runIdFull)}
                    style={{
                      padding: '12px',
                      background: isSelected ? 'rgba(87, 148, 242, 0.15)' : 'rgba(128,128,128,0.05)',
                      borderRadius: '6px',
                      borderLeft: isSelected ? '4px solid #5794f2' : '4px solid transparent',
                      cursor: 'pointer',
                      transition: 'background 0.2s',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                      <strong style={{ color: isSelected ? '#5794f2' : '#fff' }}>Run #{runIdFull.substring(0, 8)}</strong>
                      <Badge text={status} color={status === 'FINISHED' ? 'green' : status === 'FAILED' ? 'red' : 'orange'} />
                    </div>
                    <div style={{ fontSize: '12px', color: isSelected ? '#aaa' : '#888' }}>
                      {startTime ? new Date(startTime).toLocaleString() : 'Date missing'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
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
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <Button 
            variant="secondary" 
            onClick={() => location.href = `${location.pathname.split('/machine-learning')[0]}/automation-new`}
            icon="plus"
          >
            Create Automation
          </Button>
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

      {/* DFLOW: CREATE EXPERIMENTS */}
      <div className={styles.sectionContainer} style={{ marginTop: '24px' }}>
        <div className={styles.sectionHeader}>
          <Icon name="cube" size="xl" /> MLOps Experiments (DFlow)
        </div>
        <p style={{ color: 'gray', fontSize: '13px', marginBottom: '20px' }}>
          Configure and launch new model training jobs in the Kubernetes cluster.
        </p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '32px',
            background: 'rgba(128, 128, 128, 0.03)',
            padding: '24px',
            borderRadius: '8px',
            border: '1px solid rgba(128, 128, 128, 0.1)',
          }}
        >
          {/* LEFT COLUMN: Data & Configuration */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', color: '#5794f2' }}>
              <Icon name="database" /> Dataset & Model Info
            </h4>

            <Field label="Dataset (CSV File)" description="Upload the training data in CSV format.">
              <div
                style={{
                  border: '1px dashed #555',
                  borderRadius: '4px',
                  padding: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '15px',
                  background: 'rgba(128, 128, 128, 0.05)',
                  transition: 'border-color 0.2s',
                }}
              >
                <input
                  id="csv-file-upload"
                  type="file"
                  accept=".csv"
                  onChange={(e) => model.onCsvFileChange(e.target.files ? e.target.files[0] : null)}
                  style={{ display: 'none' }}
                />

                <Button
                  variant="secondary"
                  icon="upload"
                  onClick={() => document.getElementById('csv-file-upload')?.click()}
                  type="button"
                  size="sm"
                >
                  Choose File
                </Button>

                <span
                  style={{
                    color: state.trainCsvFile ? '#3274d9' : 'gray',
                    fontSize: '13px',
                    fontStyle: state.trainCsvFile ? 'normal' : 'italic',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {state.trainCsvFile ? state.trainCsvFile.name : 'No file selected...'}
                </span>
              </div>
            </Field>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <Field label="Architecture">
                <Combobox
                  options={[
                    { label: 'Ludwig', value: 'Ludwig' },
                    { label: 'Scikit-Learn', value: 'Scikit-Learn' },
                    { label: 'XGBoost', value: 'XGBoost' },
                  ]}
                  value={state.trainModelType}
                  onChange={(v) => model.onTrainModelTypeChange(typeof v === 'string' ? v : v?.value || '')}
                />
              </Field>

              <Field label="Model Name">
                <Input
                  value={state.trainModelName}
                  onChange={(e) => model.onTrainModelNameChange(e.currentTarget.value)}
                  placeholder="e.g. predictor_v1"
                />
              </Field>
            </div>

            <Field label="Experiment Label">
              <Input
                value={state.trainExperimentName}
                onChange={(e) => model.onTrainExperimentNameChange(e.currentTarget.value)}
                placeholder="e.g. maintenance_test_01"
              />
            </Field>
          </div>

          {/* RIGHT COLUMN: JSON Config & Actions */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', color: '#5794f2' }}>
              <Icon name="cog" /> Advanced Configuration (JSON)
            </h4>

            <Field description="Define input/output features and trainer parameters.">
              <TextArea
                value={state.trainConfigJson}
                onChange={(e) => model.onTrainConfigJsonChange(e.currentTarget.value)}
                rows={8}
                style={{ fontFamily: 'monospace', fontSize: '12px' }}
              />
            </Field>

            <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <Button
                onClick={model.executeTrainExperiment}
                variant="primary"
                icon={state.isTrainingModel ? 'sync' : 'play'}
                disabled={state.isTrainingModel}
                size="lg"
              >
                {state.isTrainingModel ? 'Initializing Training...' : 'Start Training Job'}
              </Button>
            </div>
          </div>
        </div>

        {/* RESULTS SECTION (Full Width below columns) */}
        {(state.trainResult || state.trainResponseObj) && (
          <div
            style={{
              marginTop: '24px',
              padding: '20px',
              background: 'rgba(50, 116, 217, 0.05)',
              borderRadius: '8px',
              borderLeft: '4px solid #3274d9',
            }}
          >
            <div className={styles.flexRow} style={{ marginBottom: '15px' }}>
              <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Icon name="clipboard-alt" /> Training Report
              </h4>
              <InlineSwitch
                label="Show Dev Logs"
                value={state.showRawLogsTrain}
                onChange={model.onToggleLogsTrain}
                transparent
              />
            </div>

            {state.showRawLogsTrain ? (
              <div className={styles.rawLogBox}>{state.trainResult}</div>
            ) : (
              <div style={{ background: 'transparent', padding: 0 }}>
                {state.trainResponseObj ? (
                  renderPrettyTrainStatus(state.trainResponseObj)
                ) : (
                  <div style={{ color: '#e02f44', padding: '10px', borderRadius: '4px' }}>{state.trainResult}</div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* DFLOW: LIST EXPERIMENTS */}
      <div className={styles.sectionContainer} style={{ marginTop: '24px' }}>
        <div
          className={styles.sectionHeader}
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div>
            <Icon name="list-ul" size="xl" /> Execution History
          </div>
          <Button
            onClick={model.fetchExperiments}
            variant="secondary"
            icon="sync"
            size="sm"
            disabled={state.isLoadingExperiments}
          >
            {state.isLoadingExperiments ? 'Refreshing...' : 'Refresh List'}
          </Button>
        </div>
        <p style={{ color: 'gray', fontSize: '13px', marginBottom: '20px' }}>
          List of all models currently tracked by the system.
        </p>

        {state.experimentsList.length === 0 ? (
          <div
            style={{
              color: 'gray',
              fontStyle: 'italic',
              padding: '20px',
              textAlign: 'center',
              background: 'rgba(128,128,128,0.05)',
              borderRadius: '4px',
            }}
          >
            {state.isLoadingExperiments ? 'Loading experiments...' : 'No experiments found in the database.'}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '15px' }}>
            {state.experimentsList.map((exp: Experiment, idx: number) => {
              // Now we use the experiment_name as the primary identifier for deletion
              const expName = exp.experiment_name;

              return (
                <div
                  key={idx}
                  style={{
                    background: 'rgba(128, 128, 128, 0.05)',
                    padding: '15px',
                    borderRadius: '6px',
                    borderTop: '3px solid #3274d9',
                  }}
                >
                  {/* CARD HEADER: Title on the left, Trash button on the right */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '15px',
                      borderBottom: '1px solid rgba(128, 128, 128, 0.2)',
                      paddingBottom: '10px',
                    }}
                  >
                    <strong
                      style={{
                        color: '#5794f2',
                        fontSize: '15px',
                        textOverflow: 'ellipsis',
                        overflow: 'hidden',
                        whiteSpace: 'nowrap',
                        maxWidth: '80%',
                      }}
                    >
                      {expName || `Unnamed Experiment`}
                    </strong>

                    <Button
                      variant="destructive"
                      icon="trash-alt"
                      size="sm"
                      fill="outline"
                      onClick={() => model.executeDeleteExperiment(expName || '')}
                      disabled={state.isDeletingExperiment}
                      title={`Delete experiment ${expName}`}
                      aria-label={`Delete experiment ${expName}`}
                    />
                  </div>

                  {/* CARD BODY: Iterate through the properties */}
                  {Object.entries(exp).map(([k, v]) => {
                    // Hide redundant or internal information
                    if (['experiment_name', 'internal_id', 'mlflow_id', 'id', 'experiment_id'].includes(k)) {
                      return null;
                    }

                    return (
                      <div key={k} style={{ fontSize: '13px', marginBottom: '6px' }}>
                        <strong style={{ color: '#a3a3a3', textTransform: 'capitalize' }}>
                          {k.replace(/_/g, ' ')}:
                        </strong>
                        <span style={{ float: 'right', fontWeight: 'bold' }}>{String(v)}</span>
                      </div>
                    );
                  })}

                  {/* ANALYZE BUTTON (REPLACES SMALL METRICS) */}
                  <Button
                    variant={state.selectedExperimentName === expName ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => model.fetchRuns(expName || '')}
                    disabled={state.isLoadingRuns}
                    style={{ marginTop: '15px', width: '100%' }}
                    icon={state.isLoadingRuns && state.selectedExperimentName === expName ? 'sync' : 'chart-line'}
                  >
                    {state.selectedExperimentName === expName ? 'Analyzing...' : 'Analyze Performance'}
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* NEW LARGE DETAILS PANEL */}
      {renderDetailsPanel()}
    </div>
  );
}
