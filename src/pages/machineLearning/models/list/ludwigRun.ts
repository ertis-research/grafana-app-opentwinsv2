import { createDataFrame, DataFrame, FieldType } from '@grafana/data';
import type { MetricHistoryPoint, Run } from 'services/mlServices';

/*
 * Reads what Ludwig logs in MLflow for every training (version), and what Bentloy answers when a deployed
 * model predicts. Ludwig logs nested settings as Python literals (single quotes, True/False/None), so they
 * are converted to JSON first; anything that cannot be read is shown raw instead of failing.
 */

export interface RunFeature {
  name: string;
  /** Ludwig feature type, e.g. number, binary, category. */
  type: string;
}

type JsonObject = Record<string, unknown>;

const isObject = (value: unknown): value is JsonObject => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Value of a param logged by Ludwig: JSON, a Python literal, or the text itself when it is neither. */
export function parseLoggedValue(value: unknown): unknown {
  if (typeof value !== 'string') {
    return value;
  }
  const text = value.trim();
  try {
    return JSON.parse(text);
  } catch {
    // A Python literal: swap the quotes and the Python constants outside the strings
    const asJson = text
      .replace(/'/g, '"')
      .replace(/\bTrue\b/g, 'true')
      .replace(/\bFalse\b/g, 'false')
      .replace(/\bNone\b/g, 'null');
    try {
      return JSON.parse(asJson);
    } catch {
      return value;
    }
  }
}

/** Ludwig renamed "numerical" to "number"; the rest of the UI uses the new names. */
const normalizeFeatureType = (type: unknown) => (type === 'numerical' ? 'number' : String(type ?? 'unknown'));

function featuresParam(run: Run, key: string): RunFeature[] {
  const parsed = parseLoggedValue(run.params?.[key]);
  if (!Array.isArray(parsed)) {
    return [];
  }
  return parsed.filter(isObject).filter((feature) => typeof feature.name === 'string').map((feature) => ({
    name: feature.name as string,
    type: normalizeFeatureType(feature.type),
  }));
}

/** Columns the version learns from and the ones it predicts. */
export const runFeatures = (run: Run) => ({
  inputs: featuresParam(run, 'input_features'),
  outputs: featuresParam(run, 'output_features'),
});

const TRAINING_SETTINGS: Array<{ key: string; label: string }> = [
  { key: 'epochs', label: 'Epochs' },
  { key: 'early_stop', label: 'Early stopping' },
  { key: 'batch_size', label: 'Batch size' },
  { key: 'learning_rate', label: 'Learning rate' },
];

/**
 * How the version was trained. Ludwig logs the trainer either as one `trainer` param holding a dict or
 * as separate `trainer.<setting>` params, depending on its version; both are read.
 */
export function trainingSettings(run: Run): Array<{ label: string; value: string }> {
  const trainer = parseLoggedValue(run.params?.trainer);
  const fromDict = isObject(trainer) ? trainer : {};
  return TRAINING_SETTINGS.flatMap(({ key, label }) => {
    const value = fromDict[key] ?? run.params?.[`trainer.${key}`];
    return value === undefined || value === null || value === '' ? [] : [{ label, value: String(value) }];
  });
}

const SPLITS = [
  { split: 'Training', prefixes: ['train', 'training'] },
  { split: 'Validation', prefixes: ['validation', 'val'] },
  { split: 'Test', prefixes: ['test'] },
];

const MODEL_GROUP = 'Model';
const MODEL_LABELS: Record<string, string> = {
  trainable_params: 'Trainable parameters',
  total_params: 'Total parameters',
  size_mb: 'Size (MB)',
};

export interface MetricGroup {
  split: string;
  metrics: Array<{ name: string; value: number }>;
}

/**
 * Joins the parts of a metric key (after the split prefix) into a display name. Only the last part
 * (the metric) gets spaces instead of underscores; the output feature is the user's own name and stays verbatim.
 */
const metricDisplayName = (parts: string[]): string =>
  parts.map((part, index) => (index === parts.length - 1 ? part.replace(/_/g, ' ') : part)).join(' · ');

/**
 * Metrics grouped by the data they were measured on (training, validation, test), recognised by the
 * first part of their name (e.g. `validation_metrics.overheating.accuracy`); the rest go to "Other".
 */
export function groupMetrics(metrics: Partial<Record<string, number>> | undefined): MetricGroup[] {
  const all = metrics ?? {};
  const groups = new Map<string, MetricGroup['metrics']>();
  for (const [key, value] of Object.entries(all)) {
    if (value === undefined) {
      continue;
    }
    const [first, ...rest] = key.split(/[./]/);
    if (first === 'model') {
      const restOfKey = rest.join(' · ');
      groups.set(MODEL_GROUP, [...(groups.get(MODEL_GROUP) ?? []), { name: MODEL_LABELS[restOfKey] ?? (restOfKey || key), value }]);
      continue;
    }
    const firstWord = first.toLowerCase().split('_')[0];
    const match = SPLITS.find(({ prefixes }) => prefixes.includes(firstWord));
    const split = match?.split ?? 'Other';
    const name = match ? metricDisplayName(rest) || first : key;
    groups.set(split, [...(groups.get(split) ?? []), { name, value }]);
  }
  return [...SPLITS.map(({ split }) => split), MODEL_GROUP, 'Other']
    .flatMap((split) => {
      const splitMetrics = groups.get(split);
      return splitMetrics ? [{ split, metrics: [...splitMetrics].sort((a, b) => a.name.localeCompare(b.name)) }] : [];
    });
}

type CurveSplit = 'Training' | 'Validation' | 'Test';

const CURVE_PREFIXES: Array<{ split: CurveSplit; prefix: string }> = [
  { split: 'Training', prefix: 'train_metrics.' },
  { split: 'Validation', prefix: 'validation_metrics.' },
  { split: 'Test', prefix: 'test_metrics.' },
];

/** One metric of one output feature, measured on each split it was logged for; drawn as a single chart. */
export interface TrainingCurve {
  /** `<feature>.<metric>`, e.g. `failure.loss`. */
  id: string;
  /** Readable id, e.g. `failure · loss`. */
  label: string;
  /** MLflow key of the metric on each split that has it. */
  keys: Partial<Record<CurveSplit, string>>;
}

const COMBINED_LOSS_ID = 'combined.loss';

/**
 * Curves that can be drawn for a run, built from its `<split>_metrics.*` keys, one per metric and
 * output feature. `combined · loss` goes first.
 */
export function trainingCurveKeys(metrics: Partial<Record<string, number>> | undefined): TrainingCurve[] {
  const curves = new Map<string, TrainingCurve>();
  for (const key of Object.keys(metrics ?? {})) {
    const match = CURVE_PREFIXES.find(({ prefix }) => key.startsWith(prefix));
    const id = match ? key.slice(match.prefix.length) : '';
    if (!match || !id) {
      continue;
    }
    const curve = curves.get(id) ?? { id, label: metricDisplayName(id.split('.')), keys: {} };
    curves.set(id, { ...curve, keys: { ...curve.keys, [match.split]: key } });
  }
  return [...curves.values()].sort((a, b) => {
    if (a.id === COMBINED_LOSS_ID || b.id === COMBINED_LOSS_ID) {
      return a.id === COMBINED_LOSS_ID ? -1 : 1;
    }
    return a.label.localeCompare(b.label);
  });
}

/**
 * Table for a chart of the curve over the epochs: an `Epoch` column and one column per split, `null`
 * where a split has no value for that step (e.g. test is not evaluated every epoch). Lives here, not in a
 * separate file, because `@grafana/data` is already a dependency of the whole plugin and it is only used with the curves.
 */
export function toEpochFrame(history: Record<string, MetricHistoryPoint[]>, curve: TrainingCurve): DataFrame {
  const series = (Object.entries(curve.keys) as Array<[CurveSplit, string]>).map(([split, key]) => ({
    split,
    valueByStep: new Map((history[key] ?? []).map((point) => [point.step, point.value])),
  }));
  const steps = [...new Set(series.flatMap(({ valueByStep }) => [...valueByStep.keys()]))].sort((a, b) => a - b);
  return createDataFrame({
    name: curve.label,
    fields: [
      { name: 'Epoch', type: FieldType.number, values: steps },
      ...series.map(({ split, valueByStep }) => ({
        name: split,
        type: FieldType.number,
        values: steps.map((step) => valueByStep.get(step) ?? null),
      })),
    ],
  });
}

/** Shown where a run has no value for a key (each run logs only its own metrics, params and tags). */
export const MISSING_VALUE = '—';

/** Rounded for display: up to 4 significant decimals, integers as they are; "—" when the run lacks the metric. */
export const formatMetric = (value: number | undefined | null) => {
  if (value === undefined || value === null || !Number.isFinite(value)) {
    return MISSING_VALUE;
  }
  return Number.isInteger(value) ? String(value) : String(Number(value.toPrecision(4)));
};

/** Duration of a run as text; undefined while it is unfinished or when start/end are unknown. */
export function formatRunDuration(startTime?: number | null, endTime?: number | null): string | undefined {
  if (!startTime || !endTime) {
    return undefined;
  }
  const seconds = Math.round((endTime - startTime) / 1000);
  // MLflow logs some runs with the same start and end time: a duration of 0 would only confuse
  if (seconds < 1) {
    return undefined;
  }
  if (seconds < 60) {
    return `${seconds}s`;
  }
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? `${minutes}m ${seconds % 60}s` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export interface PredictedOutput {
  output: string;
  value: unknown;
  /** Confidence of the predicted value, from 0 to 1, for classifications. */
  confidence?: number;
}

const PREDICTIONS_SUFFIX = '_predictions';

/** Rows with Ludwig outputs anywhere in a Bentloy answer (one prediction, a batch, or wrapped in `predictions`). */
function predictionRecords(answer: unknown): JsonObject[] {
  if (Array.isArray(answer)) {
    return answer.flatMap(predictionRecords);
  }
  if (!isObject(answer)) {
    return [];
  }
  if (Object.keys(answer).some((key) => key.endsWith(PREDICTIONS_SUFFIX))) {
    return [answer];
  }
  return Object.values(answer).flatMap(predictionRecords);
}

/** Confidence of the predicted value: `<output>_probability`, or the highest of its class probabilities. */
function confidenceOf(record: JsonObject, output: string): number | undefined {
  const probability = record[`${output}_probability`];
  if (typeof probability === 'number') {
    return probability;
  }
  const probabilities = record[`${output}_probabilities`];
  const values = Array.isArray(probabilities)
    ? probabilities
    : isObject(probabilities)
      ? Object.values(probabilities)
      : Object.entries(record)
          .filter(([key]) => key.startsWith(`${output}_probabilities_`))
          .map(([, value]) => value);
  const numbers = values.filter((value): value is number => typeof value === 'number');
  return numbers.length > 0 ? Math.max(...numbers) : undefined;
}

/** Predicted value (and confidence, when there is one) of every output, for every row sent. */
export function parsePrediction(answer: unknown): PredictedOutput[][] {
  return predictionRecords(answer).map((record) =>
    Object.keys(record)
      .filter((key) => key.endsWith(PREDICTIONS_SUFFIX))
      .map((key) => {
        const output = key.slice(0, -PREDICTIONS_SUFFIX.length);
        return { output, value: record[key], confidence: confidenceOf(record, output) };
      })
  );
}
