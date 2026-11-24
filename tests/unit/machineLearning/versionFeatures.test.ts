import {
  applyLockedFeatures,
  classifyTrainingError,
  columnsFromDataset,
  extractLockedFeatures,
  lockedFeaturesIssue,
  missingFeatureColumns,
  summarizeCsv,
  trainingFormIssue,
  trainingJsonIssue,
  emptyTrainingFields,
  LockedFeatures,
  versionFeaturesOf,
} from 'pages/machineLearning/models/form/trainingPayload';

const previousConfig = {
  model_type: 'ecd',
  input_features: [
    { name: 'temperature', type: 'number', encoder: { type: 'dense' } },
    { name: 'humidity', type: 'number' },
  ],
  output_features: [{ name: 'overheating', type: 'binary' }],
  trainer: { epochs: 5 },
};

const locked: LockedFeatures = {
  inputs: [
    { name: 'temperature', type: 'number' },
    { name: 'humidity', type: 'number' },
  ],
  outputs: [{ name: 'overheating', type: 'binary' }],
};

describe('extractLockedFeatures', () => {
  it('keeps only name and type of each feature', () => {
    expect(extractLockedFeatures(previousConfig)).toEqual(locked);
  });

  it('reads a configuration given as JSON text', () => {
    expect(extractLockedFeatures(JSON.stringify(previousConfig))).toEqual(locked);
  });

  it.each([
    ['nothing', undefined],
    ['text that is not JSON', '{oops'],
    ['no outputs', { input_features: previousConfig.input_features }],
    ['an empty list', { ...previousConfig, output_features: [] }],
    ['a feature without type', { ...previousConfig, output_features: [{ name: 'overheating' }] }],
  ])('returns null for %s', (_label, config) => {
    expect(extractLockedFeatures(config)).toBeNull();
  });
});

describe('lockedFeaturesIssue', () => {
  it('accepts the same features in another order and with other settings', () => {
    const config = {
      input_features: [{ name: 'humidity', type: 'number', preprocessing: { normalization: 'zscore' } }, { name: 'temperature', type: 'number' }],
      output_features: [{ name: 'overheating', type: 'binary' }],
      trainer: { epochs: 100 },
    };
    expect(lockedFeaturesIssue(locked, config)).toBeNull();
  });

  it('reports missing, extra and retyped features', () => {
    const config = {
      input_features: [{ name: 'temperature', type: 'category' }, { name: 'pressure', type: 'number' }],
      output_features: [{ name: 'overheating', type: 'binary' }],
    };
    const issue = lockedFeaturesIssue(locked, config);
    expect(issue).toContain('input features missing: humidity');
    expect(issue).toContain('input features not in the previous versions: pressure');
    expect(issue).toContain('"temperature" changed from number to category');
  });

  it('leaves malformed features to the structure rules', () => {
    expect(lockedFeaturesIssue(locked, { input_features: [] })).toBeNull();
  });
});

describe('missingFeatureColumns and applyLockedFeatures', () => {
  const dataset = summarizeCsv('data.csv', ['temperature,humidity,pressure,overheating', '20,40,1,yes', '21,41,2,no', '22,42,3,yes'].join('\n'));

  it('lists the feature columns the CSV lacks', () => {
    expect(missingFeatureColumns(locked, ['temperature', 'overheating'])).toEqual(['humidity']);
    expect(missingFeatureColumns(locked, dataset.columns)).toEqual([]);
  });

  it('locks the features and ignores every other column', () => {
    const columns = applyLockedFeatures(columnsFromDataset(dataset), locked);
    expect(columns.map(({ name, role, type, locked: isLocked }) => ({ name, role, type, isLocked }))).toEqual([
      { name: 'temperature', role: 'input', type: 'number', isLocked: true },
      { name: 'humidity', role: 'input', type: 'number', isLocked: true },
      { name: 'pressure', role: 'ignore', type: 'number', isLocked: true },
      { name: 'overheating', role: 'output', type: 'binary', isLocked: true },
    ]);
  });

  it('blocks the guided form when the CSV lacks a feature column', () => {
    const fields = {
      ...emptyTrainingFields(),
      modelName: 'pump',
      file: new File(['x'], 'data.csv'),
      dataset: { ...dataset, columns: ['temperature', 'overheating'] },
      columns: [],
    };
    expect(trainingFormIssue(fields, { kind: 'locked', features: locked })).toContain('humidity');
  });
});

describe('trainingJsonIssue', () => {
  const dataset = summarizeCsv('data.csv', ['temperature,humidity,overheating', '20,40,yes', '21,41,no', '22,42,yes'].join('\n'));
  const fields = { ...emptyTrainingFields(), modelName: 'pump', file: new File(['x'], 'data.csv'), dataset };
  const json = (config: unknown) => JSON.stringify(config);

  it('requires non-empty lists of features with name and type', () => {
    expect(trainingJsonIssue(fields, json({ input_features: [], output_features: [] }))).toContain('"input_features"');
    expect(trainingJsonIssue(fields, json({ input_features: [{ name: 'temperature', type: '' }], output_features: [] }))).toContain('"name" and a "type"');
  });

  it('rejects repeated feature names, also between inputs and outputs', () => {
    const config = { input_features: [{ name: 'temperature', type: 'number' }], output_features: [{ name: 'temperature', type: 'number' }] };
    expect(trainingJsonIssue(fields, json(config))).toContain('more than once');
  });

  it('checks the fixed features of a version before the columns of the CSV', () => {
    const config = { input_features: [{ name: 'temperature', type: 'number' }], output_features: [{ name: 'overheating', type: 'binary' }] };
    expect(trainingJsonIssue(fields, json(config), { kind: 'locked', features: locked })).toContain('humidity');
    expect(trainingJsonIssue(fields, json(previousConfig), { kind: 'locked', features: locked })).toBeNull();
  });

  it('does not check features when the previous configuration was unreadable', () => {
    const config = { input_features: [{ name: 'temperature', type: 'number' }], output_features: [{ name: 'overheating', type: 'binary' }] };
    expect(trainingJsonIssue(fields, json(config), { kind: 'unreadable' })).toBeNull();
  });
});

describe('versionFeaturesOf', () => {
  it('is unknown until the check answers about that model', () => {
    expect(versionFeaturesOf(undefined, { name: 'pump', status: 'exists', previousConfig })).toBeUndefined();
    expect(versionFeaturesOf('pump', undefined)).toBeUndefined();
    expect(versionFeaturesOf('pump', { name: 'other', status: 'exists', previousConfig })).toBeUndefined();
  });

  it('locks, or falls back to unreadable', () => {
    expect(versionFeaturesOf('pump', { name: 'pump', status: 'exists', previousConfig })).toEqual({ kind: 'locked', features: locked });
    expect(versionFeaturesOf('pump', { name: 'pump', status: 'exists', previousConfig: {} })).toEqual({ kind: 'unreadable' });
  });});

describe('classifyTrainingError', () => {
  it('tells the two 409 apart by their detail', () => {
    expect(classifyTrainingError({ status: 409, data: { detail: 'Missing input features: humidity' } }, 'x').kind).toBe('features');
    expect(classifyTrainingError({ status: 409, data: { detail: 'The model already has a training in progress' } }, 'x')).toEqual({
      kind: 'in_progress',
      message: 'The model already has a training in progress',
    });
  });

  it('shows the detail of a 422 and a retry text for a 502', () => {
    expect(classifyTrainingError({ status: 422, data: { detail: 'Duplicated name' } }, 'x')).toEqual({ kind: 'invalid_config', message: 'Duplicated name' });
    const temporary = classifyTrainingError({ status: 502, data: { detail: 'mlflow down' } }, 'x');
    expect(temporary.kind).toBe('temporary');
    expect(temporary.message).toContain('try again');
  });

  it('falls back to the error message', () => {
    expect(classifyTrainingError(new Error('Network down'), 'x')).toEqual({ kind: 'other', message: 'Network down' });
    expect(classifyTrainingError(undefined, 'fallback').message).toBe('fallback');
  });
});
