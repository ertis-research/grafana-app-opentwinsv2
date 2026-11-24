/*
 * Values, Ludwig configuration mapping and validation of the training form, kept apart from the form
 * UI so they can be unit tested.
 *
 * kMLOps trains with Ludwig: it receives a CSV and a Ludwig configuration, and runs
 * `LudwigModel(config).train('dataset.csv')` in a Kubernetes Job that logs the run to MLflow. The
 * configuration decides everything; the form builds it from the columns of the CSV so the user only
 * has to say what to predict and from what.
 *
 * One model is one MLflow experiment, so users never deal with MLflow terms: the model name is sent
 * as both the experiment and the registered model name, and every training of the same name becomes a
 * new version (run) of that model.
 *
 * Once deployed, the model receives a table whose columns are the input feature names: those names are
 * the "model inputs" of inference pipelines, which send the Thing property values as they are.
 */

type JsonObject = Record<string, unknown>;

/** Ludwig feature types offered by the guided form (tabular data). */
export const FEATURE_TYPES = ['number', 'binary', 'category', 'text', 'date'] as const;
export type FeatureType = (typeof FEATURE_TYPES)[number];

/** Feature types Ludwig can predict among the guided ones. */
export const OUTPUT_FEATURE_TYPES: FeatureType[] = ['number', 'binary', 'category'];

export const FEATURE_TYPE_LABELS: Record<FeatureType, string> = {
  number: 'Number',
  binary: 'Yes / no',
  category: 'Category',
  text: 'Text',
  date: 'Date',
};

/** What the model learns to do, by the type of the column it predicts. */
export const TASK_DESCRIPTIONS: Partial<Record<FeatureType, string>> = {
  number: 'predict a number (regression)',
  binary: 'answer yes or no (binary classification)',
  category: 'choose one of several classes (classification)',
};

export type ColumnRole = 'input' | 'output' | 'ignore';

export interface ColumnFields {
  name: string;
  /** Type deduced from the values, shown as a hint when the user picks another one. */
  inferredType: FeatureType;
  type: FeatureType;
  role: ColumnRole;
  /** A few values of the column, to recognise it. */
  samples: string[];
  /** Every row has a different text value, like an id or a name: it starts ignored, and the table says why. */
  looksLikeIdentifier: boolean;
  /** Keys of its Ludwig feature the form does not edit (encoder, preprocessing…), kept from the JSON. */
  extra: JsonObject;
  /** Role and type are fixed by the previous versions of the model: the table does not let the user change them. */
  locked?: boolean;
}

export interface DatasetSummary {
  fileName: string;
  rowCount: number;
  columns: string[];
  /** First rows, to infer the column types and preview the data. */
  sampleRows: string[][];
}

export type TrainingPreset = 'quick' | 'balanced' | 'thorough' | 'custom';

export interface TrainingPresetDefinition {
  label: string;
  description: string;
  epochs: number;
  earlyStop: number;
}

/** How long Ludwig trains: passes over the data (epochs) and patience before stopping early. */
export const TRAINING_PRESETS: Record<Exclude<TrainingPreset, 'custom'>, TrainingPresetDefinition> = {
  quick: { label: 'Quick', description: 'A first model in a few minutes.', epochs: 10, earlyStop: 3 },
  balanced: { label: 'Balanced', description: 'A good default for most datasets.', epochs: 50, earlyStop: 5 },
  thorough: { label: 'Thorough', description: 'Longer training, for larger datasets.', epochs: 150, earlyStop: 10 },
};

export interface TrainingFormFields {
  /** Name of the model: also its MLflow experiment, whose runs are its versions. */
  modelName: string;
  file: File | null;
  dataset: DatasetSummary | null;
  columns: ColumnFields[];
  preset: TrainingPreset;
  epochs: string;
  earlyStop: string;
  /** 'auto' lets Ludwig choose. */
  batchSize: string;
  learningRate: string;
  /** Trainer keys the form does not edit, kept from the JSON. */
  trainerExtra: JsonObject;
  /** Top-level keys of the configuration the form does not edit (combiner, preprocessing…). */
  configExtra: JsonObject;
}

export const emptyTrainingFields = (): TrainingFormFields => ({
  modelName: '',
  file: null,
  dataset: null,
  columns: [],
  preset: 'balanced',
  epochs: String(TRAINING_PRESETS.balanced.epochs),
  earlyStop: String(TRAINING_PRESETS.balanced.earlyStop),
  batchSize: 'auto',
  learningRate: 'auto',
  trainerExtra: {},
  configExtra: {},
});

const isObject = (value: unknown): value is JsonObject => typeof value === 'object' && value !== null && !Array.isArray(value);
const isFeatureType = (value: unknown): value is FeatureType => FEATURE_TYPES.includes(value as FeatureType);

// ---------------------------------------------------------------- CSV

/** Rows analysed to infer the column types; enough for a reliable guess without parsing huge files. */
const SAMPLE_ROWS = 500;

/** Splits CSV text into rows of fields (RFC 4180: quoted fields may contain commas, quotes and newlines). */
export function parseCsv(text: string, maxRows = Number.POSITIVE_INFINITY): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length && rows.length < maxRows; i++) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') {
        i++;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }
  if ((field !== '' || row.length > 0) && rows.length < maxRows) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ''));
}

/** Header, size and first rows of a CSV file. Throws an Error explaining why the file cannot be used. */
export function summarizeCsv(fileName: string, text: string): DatasetSummary {
  const rows = parseCsv(text, SAMPLE_ROWS + 1);
  if (rows.length === 0) {
    throw new Error('The file is empty.');
  }
  const columns = rows[0].map((name) => name.trim());
  if (columns.length < 2) {
    throw new Error('The file needs at least two columns separated by commas: one to predict and one to learn from.');
  }
  if (columns.some((name) => !name)) {
    throw new Error('Every column needs a name in the first row of the file.');
  }
  if (new Set(columns).size !== columns.length) {
    throw new Error('Two columns have the same name in the first row of the file.');
  }
  // Counted on the whole text, without parsing it all: quoted newlines are rare in telemetry data
  const rowCount = text.split(/\r\n|\n|\r/).filter((line) => line.trim() !== '').length - 1;
  return { fileName, rowCount, columns, sampleRows: rows.slice(1) };
}

const NUMBER_PATTERN = /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/;
const BOOLEAN_VALUES = ['true', 'false', 'yes', 'no', 't', 'f', 'y', 'n'];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$|^\d{1,2}\/\d{1,2}\/\d{2,4}$/;

/** Ludwig type that best fits the values of a column. */
export function inferFeatureType(values: string[]): FeatureType {
  const present = values.map((value) => value.trim()).filter(Boolean);
  if (present.length === 0) {
    return 'category';
  }
  const distinct = new Set(present.map((value) => value.toLowerCase()));
  if (distinct.size <= 2 && [...distinct].every((value) => BOOLEAN_VALUES.includes(value) || value === '0' || value === '1')) {
    return 'binary';
  }
  if (present.every((value) => NUMBER_PATTERN.test(value))) {
    return 'number';
  }
  if (present.every((value) => DATE_PATTERN.test(value))) {
    return 'date';
  }
  const averageLength = present.reduce((total, value) => total + value.length, 0) / present.length;
  const averageWords = present.reduce((total, value) => total + value.split(/\s+/).length, 0) / present.length;
  return averageLength > 30 || averageWords > 3 ? 'text' : 'category';
}

/**
 * Columns of a dataset with their deduced type. Text columns with a different value in every row (ids,
 * names…) start ignored: the model would only memorize them, which does not help to predict new cases.
 */
export function columnsFromDataset(dataset: DatasetSummary): ColumnFields[] {
  return dataset.columns.map((name, index) => {
    const values = dataset.sampleRows.map((row) => row[index] ?? '');
    const type = inferFeatureType(values);
    const present = values.filter((value) => value.trim());
    const looksLikeId = (type === 'category' || type === 'text') && present.length > 10 && new Set(present).size === present.length;
    return {
      name,
      inferredType: type,
      type,
      role: looksLikeId ? 'ignore' : 'input',
      samples: [...new Set(present)].slice(0, 3),
      looksLikeIdentifier: looksLikeId,
      extra: {},
    };
  });
}

// ---------------------------------------------------------------- Ludwig configuration

const autoOrNumber = (text: string): number | 'auto' => (text.trim() === '' || text.trim() === 'auto' ? 'auto' : Number(text));

const feature = (column: ColumnFields) => ({ name: column.name, type: column.type, ...column.extra });

/** Ludwig configuration sent to kMLOps. Expects fields without {@link trainingFormIssue}. */
export function buildLudwigConfig(fields: TrainingFormFields): JsonObject {
  return {
    model_type: 'ecd',
    input_features: fields.columns.filter((column) => column.role === 'input').map(feature),
    output_features: fields.columns.filter((column) => column.role === 'output').map(feature),
    trainer: {
      epochs: Number(fields.epochs),
      early_stop: Number(fields.earlyStop),
      batch_size: autoOrNumber(fields.batchSize),
      learning_rate: autoOrNumber(fields.learningRate),
      ...fields.trainerExtra,
    },
    ...fields.configExtra,
  };
}

const presetFor = (epochs: string, earlyStop: string): TrainingPreset =>
  (Object.entries(TRAINING_PRESETS).find(([, preset]) => String(preset.epochs) === epochs && String(preset.earlyStop) === earlyStop)?.[0] as TrainingPreset) ??
  'custom';

/**
 * Form values for a Ludwig configuration written by hand, on the columns of the loaded CSV. Keys the
 * form does not edit are kept. Returns null when the configuration cannot be shown in the form: no
 * dataset loaded, features that are not columns of the CSV, or types the guided form does not offer.
 */
export function parseLudwigConfig(config: unknown, fields: TrainingFormFields): TrainingFormFields | null {
  if (!isObject(config) || !fields.dataset) {
    return null;
  }
  const { model_type: modelType, input_features: inputs, output_features: outputs, trainer, ...configExtra } = config;
  if ((modelType !== undefined && modelType !== 'ecd') || !Array.isArray(inputs) || !Array.isArray(outputs) || (trainer !== undefined && !isObject(trainer))) {
    return null;
  }
  const roles = new Map<string, { role: ColumnRole; type: FeatureType; extra: JsonObject }>();
  for (const [role, features] of [['input', inputs], ['output', outputs]] as const) {
    for (const item of features) {
      if (!isObject(item) || typeof item.name !== 'string' || !isFeatureType(item.type) || !fields.dataset.columns.includes(item.name) || roles.has(item.name)) {
        return null;
      }
      const { name, type, ...extra } = item;
      roles.set(name, { role, type, extra });
    }
  }
  const { epochs, early_stop: earlyStop, batch_size: batchSize, learning_rate: learningRate, ...trainerExtra } = isObject(trainer) ? trainer : {};
  const epochsText = epochs === undefined ? fields.epochs : String(epochs);
  const earlyStopText = earlyStop === undefined ? fields.earlyStop : String(earlyStop);
  return {
    ...fields,
    columns: fields.columns.map((column) => {
      const assigned = roles.get(column.name);
      return assigned ? { ...column, ...assigned } : { ...column, role: 'ignore', extra: {} };
    }),
    preset: presetFor(epochsText, earlyStopText),
    epochs: epochsText,
    earlyStop: earlyStopText,
    batchSize: batchSize === undefined ? 'auto' : String(batchSize),
    learningRate: learningRate === undefined ? 'auto' : String(learningRate),
    trainerExtra,
    configExtra,
  };
}

// ---------------------------------------------------------------- Validation

/**
 * Model names become MLflow experiments (which travel in kMLOps URLs), MLflow registered models and
 * Bentloy service names, so they keep to letters, digits, dots, hyphens and underscores.
 */
const MODEL_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function namesIssue(fields: TrainingFormFields): string | null {
  if (!fields.modelName.trim()) {
    return 'Write a name for the model.';
  }
  if (!MODEL_NAME_PATTERN.test(fields.modelName.trim())) {
    return 'The model name can only have letters, digits, dots, hyphens and underscores, without spaces.';
  }
  if (!fields.file || !fields.dataset) {
    return 'Upload the CSV file with the training data.';
  }
  if (fields.dataset.rowCount < 2) {
    return 'The file needs at least two rows of data under its header.';
  }
  return null;
}

/**
 * Answer of kMLOps about whether a model name is taken. It carries the name it was asked for, so an
 * answer about an older text of the field is never taken for the current one.
 * 'unknown' means the check failed (not a 404): it does not block, kMLOps itself rejects bad requests.
 */
export interface ModelNameCheck {
  name: string;
  status: 'exists' | 'missing' | 'unknown';
  /** Ludwig configuration kMLOps returned for the existing model (only with status 'exists'). */
  previousConfig?: unknown;
}

// ---------------------------------------------------------------- Features fixed by the model

/** Name and type of a Ludwig feature: what kMLOps compares between the versions of a model. */
export interface FeatureSignature {
  name: string;
  type: string;
}

/** Input and output features of a Ludwig configuration, without their other settings. */
export interface LockedFeatures {
  inputs: FeatureSignature[];
  outputs: FeatureSignature[];
}

/**
 * What the previous versions of a model fix for a new version. `unreadable` means the previous
 * configuration could not be read: the form does not lock anything and the server checks the features.
 */
export type VersionFeatures = { kind: 'locked'; features: LockedFeatures } | { kind: 'unreadable' };

const signaturesOf = (list: unknown): FeatureSignature[] | null => {
  if (!Array.isArray(list) || list.length === 0) {
    return null;
  }
  const signatures: FeatureSignature[] = [];
  for (const item of list) {
    if (!isObject(item) || typeof item.name !== 'string' || !item.name.trim() || typeof item.type !== 'string' || !item.type.trim()) {
      return null;
    }
    signatures.push({ name: item.name, type: item.type });
  }
  return signatures;
};

/** A Ludwig configuration as an object; kMLOps may give it as an object or as JSON text. */
export function readConfigObject(config: unknown): JsonObject | null {
  if (typeof config === 'string') {
    try {
      const parsed: unknown = JSON.parse(config);
      return isObject(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  return isObject(config) ? config : null;
}

/** Input and output features (name and type) of a Ludwig configuration, or null when it has no valid ones. */
export function extractLockedFeatures(config: unknown): LockedFeatures | null {
  const parsed = readConfigObject(config);
  if (!parsed) {
    return null;
  }
  const inputs = signaturesOf(parsed.input_features);
  const outputs = signaturesOf(parsed.output_features);
  return inputs && outputs ? { inputs, outputs } : null;
}

/** Features the new version must keep, from the answer of the name check; undefined while unknown or not a version. */
export function versionFeaturesOf(versionOf: string | undefined, check: ModelNameCheck | undefined): VersionFeatures | undefined {
  if (!versionOf || check?.name !== versionOf || check.status !== 'exists') {
    return undefined;
  }
  const features = extractLockedFeatures(check.previousConfig);
  return features ? { kind: 'locked', features } : { kind: 'unreadable' };
}

/** Features whose type the guided form cannot show (it only offers {@link FEATURE_TYPES}). */
export const unguidedFeatures = (locked: LockedFeatures): FeatureSignature[] =>
  [...locked.inputs, ...locked.outputs].filter((item) => !isFeatureType(item.type));

/** Columns the model needs that the CSV does not have. */
export function missingFeatureColumns(locked: LockedFeatures, datasetColumns: string[]): string[] {
  return [...locked.inputs, ...locked.outputs].map((item) => item.name).filter((name) => !datasetColumns.includes(name));
}

/**
 * Applies the fixed features to the columns of the CSV: features get their role and type, and every other
 * column is ignored, so the new version has exactly the features of the previous ones.
 */
export function applyLockedFeatures(columns: ColumnFields[], locked: LockedFeatures): ColumnFields[] {
  return columns.map((column) => {
    const output = locked.outputs.find((item) => item.name === column.name);
    const input = locked.inputs.find((item) => item.name === column.name);
    const fixed = output ?? input;
    if (!fixed) {
      return { ...column, role: 'ignore', extra: {}, locked: true };
    }
    // A type the guided form does not offer cannot be shown: trainingFormIssue sends the user to the JSON mode
    return isFeatureType(fixed.type) ? { ...column, role: output ? 'output' : 'input', type: fixed.type, extra: {}, locked: true } : column;
  });
}

/**
 * Explains how the features of a configuration differ from the fixed ones (order does not matter), or null
 * when they match. kMLOps rejects (409) a different set, so this tells it before sending the CSV.
 */
export function lockedFeaturesIssue(locked: LockedFeatures, config: unknown): string | null {
  const current = extractLockedFeatures(config);
  if (!current) {
    // Missing or malformed features are explained by the structure rules
    return null;
  }
  const problems: string[] = [];
  for (const [label, expected, actual] of [
    ['input', locked.inputs, current.inputs],
    ['output', locked.outputs, current.outputs],
  ] as const) {
    const missing = expected.filter((item) => !actual.some((other) => other.name === item.name)).map((item) => item.name);
    const extra = actual.filter((item) => !expected.some((other) => other.name === item.name)).map((item) => item.name);
    if (missing.length > 0) {
      problems.push(`${label} features missing: ${missing.join(', ')}`);
    }
    if (extra.length > 0) {
      problems.push(`${label} features not in the previous versions: ${extra.join(', ')}`);
    }
    for (const item of actual) {
      const before = expected.find((other) => other.name === item.name);
      if (before && before.type !== item.type) {
        problems.push(`"${item.name}" changed from ${before.type} to ${item.type}`);
      }
    }
  }
  return problems.length === 0
    ? null
    : `The features must stay the same as in the previous versions of this model (${problems.join('; ')}). To use other features, train a new model.`;
}

/** How the submit failed, to show it in the form with what the user can do about it. */
export interface TrainingSubmitError {
  kind: 'features' | 'in_progress' | 'invalid_config' | 'temporary' | 'other';
  message: string;
}

/**
 * Classifies a failed `POST /api/mlops/experiments`. kMLOps answers 409 for two different reasons and
 * only the `detail` text tells them apart: the feature mismatch always talks about features.
 */
export function classifyTrainingError(error: unknown, fallback: string): TrainingSubmitError {
  const { status, data } = (error ?? {}) as { status?: number; data?: { detail?: unknown } | string };
  const detail = typeof data === 'object' && typeof data?.detail === 'string' ? data.detail : undefined;
  const message = detail ?? (typeof data === 'string' && data.trim() ? data : undefined) ?? (error as Error | undefined)?.message ?? fallback;
  if (status === 409) {
    return /feature/i.test(message) ? { kind: 'features', message } : { kind: 'in_progress', message };
  }
  if (status === 422 && detail) {
    return { kind: 'invalid_config', message: detail };
  }
  if (status === 502) {
    return { kind: 'temporary', message: "Temporary problem reading the model's versions. Nothing was created; try again." };
  }
  return { kind: 'other', message };
}

/**
 * Problem with the model name that depends on whether the model exists. `versionOf` is the model the
 * user is adding a version to; without it the form creates a new model, so a taken name is an error
 * (the training would silently become a version of the other model). While the check has no answer for
 * the current name the form is blocked, so a submit cannot race through.
 */
export function modelNameIssue(modelName: string, versionOf: string | undefined, check: ModelNameCheck | undefined): string | null {
  const name = modelName.trim();
  // The name rules of the form already explain an empty or malformed name
  if (!name || !MODEL_NAME_PATTERN.test(name)) {
    return null;
  }
  if (check?.name !== name) {
    return 'Checking the model name…';
  }
  if (check.status === 'exists' && !versionOf) {
    return `A model called ${name} already exists. Train a new version of it instead.`;
  }
  if (check.status === 'missing' && versionOf) {
    return `There is no model called ${name}.`;
  }
  return null;
}

const isPositiveInteger = (text: string) => /^\d+$/.test(text.trim()) && Number(text) > 0;

/** First problem that keeps the form from being submitted, in plain words; null when it is complete. */
export function trainingFormIssue(fields: TrainingFormFields, versionFeatures?: VersionFeatures): string | null {
  const issue = namesIssue(fields);
  if (issue) {
    return issue;
  }
  if (versionFeatures?.kind === 'locked') {
    const unguided = unguidedFeatures(versionFeatures.features);
    if (unguided.length > 0) {
      return `The previous versions use kinds of data the guided form does not offer (${unguided.map((item) => `${item.name}: ${item.type}`).join(', ')}). Use the JSON mode.`;
    }
    const missing = missingFeatureColumns(versionFeatures.features, fields.dataset?.columns ?? []);
    if (missing.length > 0) {
      return `The CSV is missing columns that the previous versions of this model use: ${missing.join(', ')}.`;
    }
  }
  const outputs = fields.columns.filter((column) => column.role === 'output');
  if (outputs.length === 0) {
    return 'Mark the column to predict as "Predict" in Columns.';
  }
  const unpredictable = outputs.find((column) => !OUTPUT_FEATURE_TYPES.includes(column.type));
  if (unpredictable) {
    return `"${unpredictable.name}" is ${FEATURE_TYPE_LABELS[unpredictable.type].toLowerCase()}: the guided form can only predict numbers, yes/no values and categories.`;
  }
  if (!fields.columns.some((column) => column.role === 'input')) {
    return 'Use at least one column as input: the model learns to predict from them.';
  }
  if (!isPositiveInteger(fields.epochs)) {
    return 'The number of epochs must be a whole number greater than 0.';
  }
  if (!isPositiveInteger(fields.earlyStop)) {
    return 'Early stopping must be a whole number of epochs greater than 0.';
  }
  if (fields.batchSize.trim() !== 'auto' && !isPositiveInteger(fields.batchSize)) {
    return 'The batch size must be "auto" or a whole number greater than 0.';
  }
  const learningRate = fields.learningRate.trim();
  if (learningRate !== 'auto' && !(Number(learningRate) > 0)) {
    return 'The learning rate must be "auto" or a number greater than 0, e.g. 0.001.';
  }
  return null;
}

/** Problem of a Ludwig configuration written by hand, plus the shared data and names; null when it can be sent. */
export function trainingJsonIssue(fields: TrainingFormFields, jsonString: string, versionFeatures?: VersionFeatures): string | null {
  const issue = namesIssue(fields);
  if (issue) {
    return issue;
  }
  let config: unknown;
  try {
    config = JSON.parse(jsonString);
  } catch (error) {
    return `The configuration is not valid JSON: ${(error as Error).message}`;
  }
  if (!isObject(config)) {
    return 'The configuration must be a JSON object.';
  }
  // Same rules as kMLOps (422): both lists, every feature with name and type, no repeated names
  const seenNames = new Set<string>();
  for (const key of ['input_features', 'output_features'] as const) {
    const features = config[key];
    if (!Array.isArray(features) || features.length === 0) {
      return `The configuration needs "${key}" with at least one feature.`;
    }
    for (const item of features) {
      if (!isObject(item) || typeof item.name !== 'string' || !item.name.trim() || typeof item.type !== 'string' || !item.type.trim()) {
        return `Every entry of "${key}" needs a "name" and a "type".`;
      }
      if (seenNames.has(item.name)) {
        return `The feature "${item.name}" appears more than once: every feature needs a different name.`;
      }
      seenNames.add(item.name);
    }
  }
  if (versionFeatures?.kind === 'locked') {
    const mismatch = lockedFeaturesIssue(versionFeatures.features, config);
    if (mismatch) {
      return mismatch;
    }
  }
  for (const key of ['input_features', 'output_features'] as const) {
    for (const item of config[key] as JsonObject[]) {
      if (!fields.dataset?.columns.includes(item.name as string)) {
        return `"${item.name}" is not a column of ${fields.dataset?.fileName ?? 'the CSV'}.`;
      }
    }
  }
  return null;
}
