import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getDefaultTimeRange, LoadingState } from '@grafana/data';
import { PanelRenderer } from '@grafana/runtime';
import { Alert, Combobox, ComboboxOption, LoadingPlaceholder, useStyles2 } from '@grafana/ui';
import { describeApiError, isNotFound } from 'services/baseClient';
import { mlService, MetricHistoryPoint, Run } from 'services/mlServices';
import { toEpochFrame, trainingCurveKeys } from './ludwigRun';
import { getModelViewStyles } from './modelView.styles';

const CHART_HEIGHT_PX = 280;

type HistoryResult =
  | { status: 'ready'; history: Record<string, MetricHistoryPoint[]> }
  /** kMLOps has not deployed the history endpoint (404): expected, not an error. */
  | { status: 'unavailable' }
  | { status: 'error'; message: string };

interface TrainingCurvesProps {
  /** Version whose per-epoch metrics are plotted. */
  run: Run;
  /** MLflow experiment (the model) the run belongs to. */
  experimentName: string;
}

/**
 * How each metric of a version evolved epoch by epoch, one line per data split. The whole history of the
 * run is requested once; choosing another metric only changes what is plotted. Renders nothing for runs
 * that logged no per-split metrics (old versions).
 */
export const TrainingCurves = ({ run, experimentName }: TrainingCurvesProps) => {
  const styles = useStyles2(getModelViewStyles);
  const curves = useMemo(() => trainingCurveKeys(run.metrics), [run.metrics]);
  // The result is tagged with the request it answers, so a run change shows "loading" without resetting state in the effect
  const requestKey = `${experimentName}/${run.id}`;
  const [loaded, setLoaded] = useState<{ requestKey: string; result: HistoryResult }>();
  const history = useMemo<HistoryResult | { status: 'loading' }>(
    () => (loaded?.requestKey === requestKey ? loaded.result : { status: 'loading' }),
    [loaded, requestKey]
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [width, setWidth] = useState(0);
  const chartRef = useRef<HTMLDivElement>(null);
  const hasCurves = curves.length > 0;

  useEffect(() => {
    if (!hasCurves) {
      return;
    }
    const controller = new AbortController();
    const keys = curves.flatMap((curve) => Object.values(curve.keys).filter((key): key is string => Boolean(key)));
    mlService
      .getRunMetricHistory(experimentName, run.id, keys, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setLoaded({ requestKey, result: { status: 'ready', history: result } });
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) {
          return;
        }
        setLoaded({
          requestKey,
          result: isNotFound(err)
            ? { status: 'unavailable' }
            : { status: 'error', message: describeApiError(err, 'Could not load the training curves.') },
        });
      });
    return () => controller.abort();
  }, [curves, hasCurves, experimentName, run.id, requestKey]);

  const selectedCurve = curves.find((curve) => curve.id === selectedId) ?? curves[0];

  const frame = useMemo(
    () => (history.status === 'ready' && selectedCurve ? toEpochFrame(history.history, selectedCurve) : undefined),
    [history, selectedCurve]
  );
  const pointCount = frame?.length ?? 0;
  const showChart = history.status === 'ready' && pointCount > 1;

  // The chart needs a pixel width; the wrapper only exists once the history is there
  useEffect(() => {
    const element = chartRef.current;
    if (!element || typeof ResizeObserver === 'undefined') {
      return;
    }
    setWidth(Math.floor(element.clientWidth));
    const observer = new ResizeObserver((entries) => {
      setWidth(Math.floor(entries[0].contentRect.width));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [showChart]);

  if (!hasCurves) {
    return null;
  }

  const options: Array<ComboboxOption<string>> = curves.map((curve) => ({ value: curve.id, label: curve.label }));

  return (
    <section className={styles.card}>
      <div className={styles.cardHeader}>
        <h4 className={styles.cardTitle}>Training curves</h4>
        <div className={styles.versionSelect}>
          <Combobox
            options={options}
            value={selectedCurve?.id ?? null}
            onChange={(option) => setSelectedId(option.value)}
          />
        </div>
      </div>
      <p className={styles.cardHint}>How each metric evolved epoch by epoch on each part of the data.</p>
      {history.status === 'loading' && <LoadingPlaceholder text="Loading training curves..." />}
      {history.status === 'unavailable' && <span className={styles.muted}>Epoch history is not available yet.</span>}
      {history.status === 'error' && <Alert severity="warning" title={history.message} />}
      {history.status === 'ready' && !showChart && (
        <span className={styles.muted}>No per-epoch history for this metric.</span>
      )}
      {showChart && frame && (
        <div ref={chartRef}>
          {width > 0 && (
            <PanelRenderer
              pluginId="trend"
              title=""
              width={width}
              height={CHART_HEIGHT_PX}
              data={{ series: [frame], state: LoadingState.Done, timeRange: getDefaultTimeRange() }}
              options={{
                xField: 'Epoch',
                legend: { showLegend: true, displayMode: 'list', placement: 'bottom' },
                tooltip: { mode: 'multi', sort: 'none' },
              }}
              fieldConfig={{ defaults: {}, overrides: [] }}
            />
          )}
        </div>
      )}
    </section>
  );
};
