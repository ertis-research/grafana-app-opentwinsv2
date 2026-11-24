import {
  buildLudwigConfig,
  columnsFromDataset,
  emptyTrainingFields,
  inferFeatureType,
  modelNameIssue,
  parseCsv,
  parseLudwigConfig,
  summarizeCsv,
  trainingFormIssue,
  TrainingFormFields,
  trainingJsonIssue,
} from 'pages/machineLearning/models/form/trainingPayload';

const csv = [
  'timestamp,device,temperature,humidity,status,overheating',
  ...Array.from({ length: 12 }, (_, i) => `2026-01-0${(i % 9) + 1}T10:00:00Z,device-${i},${20 + i}.5,${40 + i},${i % 2 ? 'ok' : 'warning'},${i % 3 === 0 ? 'yes' : 'no'}`),
].join('\n');

/** Form with the CSV above loaded, predicting overheating from temperature and humidity. */
const loadedFields = (): TrainingFormFields => {
  const dataset = summarizeCsv('telemetry.csv', csv);
  const columns = columnsFromDataset(dataset).map((column) => ({
    ...column,
    role: column.name === 'overheating' ? ('output' as const) : ['temperature', 'humidity'].includes(column.name) ? ('input' as const) : ('ignore' as const),
  }));
  return {
    ...emptyTrainingFields(),
    modelName: 'overheating-detector',
    file: new File([csv], 'telemetry.csv', { type: 'text/csv' }),
    dataset,
    columns,
  };
};

describe('CSV reading', () => {
  it('splits quoted fields with commas, quotes and newlines', () => {
    expect(parseCsv('a,b\n"x, y","say ""hi""\nthere"\r\n1,2\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"\nthere'],
      ['1', '2'],
    ]);
  });

  it('summarizes the header and size, and rejects files the model cannot learn from', () => {
    const dataset = summarizeCsv('telemetry.csv', csv);
    expect(dataset.columns).toEqual(['timestamp', 'device', 'temperature', 'humidity', 'status', 'overheating']);
    expect(dataset.rowCount).toBe(12);
    expect(() => summarizeCsv('a.csv', 'only\n1')).toThrow(/two columns/);
    expect(() => summarizeCsv('a.csv', 'a,a\n1,2')).toThrow(/same name/);
  });
});

describe('column types', () => {
  it('deduces the Ludwig type of each column', () => {
    expect(inferFeatureType(['1.5', '-2', '3e2'])).toBe('number');
    expect(inferFeatureType(['yes', 'no', 'yes'])).toBe('binary');
    expect(inferFeatureType(['0', '1'])).toBe('binary');
    expect(inferFeatureType(['2026-01-01', '2026-01-02T10:00:00Z'])).toBe('date');
    expect(inferFeatureType(['ok', 'warning'])).toBe('category');
    expect(inferFeatureType(['the pump made a strange noise this morning'])).toBe('text');
  });

  it('starts identifier-like columns ignored', () => {
    const columns = columnsFromDataset(summarizeCsv('telemetry.csv', csv));
    expect(columns.find((column) => column.name === 'device')).toMatchObject({ role: 'ignore', looksLikeIdentifier: true });
    expect(columns.find((column) => column.name === 'temperature')).toMatchObject({ type: 'number', role: 'input' });
    expect(columns.find((column) => column.name === 'overheating')?.type).toBe('binary');
  });
});

describe('Ludwig configuration', () => {
  it('builds the features from the column roles and the trainer from the preset', () => {
    expect(buildLudwigConfig(loadedFields())).toEqual({
      model_type: 'ecd',
      input_features: [
        { name: 'temperature', type: 'number' },
        { name: 'humidity', type: 'number' },
      ],
      output_features: [{ name: 'overheating', type: 'binary' }],
      trainer: { epochs: 50, early_stop: 5, batch_size: 'auto', learning_rate: 'auto' },
    });
  });

  it('reads a configuration back onto the columns, keeping what the form does not edit', () => {
    const fields = loadedFields();
    const config = {
      ...buildLudwigConfig(fields),
      input_features: [{ name: 'temperature', type: 'number', preprocessing: { normalization: 'zscore' } }],
      trainer: { epochs: 10, early_stop: 3, batch_size: 64, learning_rate: 'auto', optimizer: { type: 'adam' } },
      combiner: { type: 'concat' },
    };
    const parsed = parseLudwigConfig(config, fields)!;
    expect(parsed.preset).toBe('quick');
    expect(parsed.columns.find((column) => column.name === 'humidity')?.role).toBe('ignore');
    expect(buildLudwigConfig(parsed)).toEqual(config);
  });

  it('rejects configurations the guided form cannot show', () => {
    const fields = loadedFields();
    expect(parseLudwigConfig({ input_features: [{ name: 'pressure', type: 'number' }], output_features: [] }, fields)).toBeNull();
    expect(parseLudwigConfig({ input_features: [{ name: 'temperature', type: 'image' }], output_features: [] }, fields)).toBeNull();
    expect(parseLudwigConfig({ model_type: 'llm', input_features: [], output_features: [] }, fields)).toBeNull();
    expect(parseLudwigConfig({ input_features: [], output_features: [] }, { ...fields, dataset: null })).toBeNull();
  });
});

describe('validation', () => {
  it('accepts a complete form and explains the problems', () => {
    expect(trainingFormIssue(loadedFields())).toBeNull();
    expect(trainingFormIssue({ ...loadedFields(), modelName: 'my model' })).toMatch(/without spaces/);
    expect(trainingFormIssue({ ...loadedFields(), file: null, dataset: null })).toMatch(/Upload the CSV/);
    const noTarget = loadedFields();
    noTarget.columns = noTarget.columns.map((column) => ({ ...column, role: column.role === 'output' ? 'ignore' : column.role }));
    expect(trainingFormIssue(noTarget)).toMatch(/Mark the column to predict/);
    const dateTarget = loadedFields();
    dateTarget.columns = dateTarget.columns.map((column) => (column.name === 'timestamp' ? { ...column, role: 'output' } : column));
    expect(trainingFormIssue(dateTarget)).toMatch(/"timestamp" is date/);
    expect(trainingFormIssue({ ...loadedFields(), learningRate: 'fast' })).toMatch(/learning rate/);
  });

  it('checks a hand-written configuration against the CSV', () => {
    const fields = loadedFields();
    expect(trainingJsonIssue(fields, JSON.stringify(buildLudwigConfig(fields)))).toBeNull();
    expect(trainingJsonIssue(fields, '{')).toMatch(/not valid JSON/);
    expect(trainingJsonIssue(fields, '{"input_features": [{"name": "temperature", "type": "number"}]}')).toMatch(/output_features/);
    expect(trainingJsonIssue(fields, '{"input_features": [{"name": "pressure", "type": "number"}], "output_features": [{"name": "overheating", "type": "binary"}]}')).toMatch(
      /"pressure" is not a column/
    );
  });
});

describe('modelNameIssue', () => {
  it('blocks a name that already exists when creating a new model', () => {
    expect(modelNameIssue('pump', undefined, { name: 'pump', status: 'exists' })).toMatch(/already exists/);
    expect(modelNameIssue('pump', undefined, { name: 'pump', status: 'missing' })).toBeNull();
  });

  it('blocks a model that does not exist when adding a version', () => {
    expect(modelNameIssue('pump', 'pump', { name: 'pump', status: 'missing' })).toMatch(/no model called pump/);
    expect(modelNameIssue('pump', 'pump', { name: 'pump', status: 'exists' })).toBeNull();
  });

  it('blocks while there is no answer for the name written now', () => {
    expect(modelNameIssue('pump', undefined, undefined)).toMatch(/Checking/);
    expect(modelNameIssue('pump-2', undefined, { name: 'pump', status: 'missing' })).toMatch(/Checking/);
  });

  it('does not block when the check failed for another reason than a missing model', () => {
    expect(modelNameIssue('pump', undefined, { name: 'pump', status: 'unknown' })).toBeNull();
    expect(modelNameIssue('pump', 'pump', { name: 'pump', status: 'unknown' })).toBeNull();
  });

  it('leaves empty or malformed names to the form rules', () => {
    expect(modelNameIssue('  ', undefined, undefined)).toBeNull();
    expect(modelNameIssue('my model', undefined, undefined)).toBeNull();
  });
});
