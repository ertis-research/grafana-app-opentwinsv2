import { formatMetric, formatRunDuration, MISSING_VALUE, groupMetrics, parseLoggedValue, parsePrediction, runFeatures, toEpochFrame, trainingCurveKeys, trainingSettings } from 'pages/machineLearning/models/list/ludwigRun';
import type { Run } from 'services/mlServices';

const run = (params: Record<string, string>, metrics: Record<string, number> = {}): Run =>
  ({ id: 'r1', runId: 'r1', status: 'FINISHED', source: 'mlflow', experimentId: '1', params, metrics, tags: {} }) as Run;

describe('Ludwig params', () => {
  it('reads Python literals logged by Ludwig', () => {
    expect(parseLoggedValue("[{'name': 'temp', 'type': 'number', 'tied': None, 'flag': True}]")).toEqual([
      { name: 'temp', type: 'number', tied: null, flag: true },
    ]);
    expect(parseLoggedValue('not a literal')).toBe('not a literal');
  });

  it('gives the inputs and outputs of a version, with the current type names', () => {
    const features = runFeatures(
      run({
        input_features: "[{'name': 'temperature', 'type': 'numerical'}, {'name': 'status', 'type': 'category'}]",
        output_features: "[{'name': 'overheating', 'type': 'binary'}]",
      })
    );
    expect(features.inputs).toEqual([
      { name: 'temperature', type: 'number' },
      { name: 'status', type: 'category' },
    ]);
    expect(features.outputs).toEqual([{ name: 'overheating', type: 'binary' }]);
    expect(runFeatures(run({})).inputs).toEqual([]);
  });

  it('reads the training settings from a trainer dict or from separate params', () => {
    expect(trainingSettings(run({ trainer: "{'epochs': 50, 'early_stop': 5, 'batch_size': 'auto'}" }))).toEqual([
      { label: 'Epochs', value: '50' },
      { label: 'Early stopping', value: '5' },
      { label: 'Batch size', value: 'auto' },
    ]);
    expect(trainingSettings(run({ 'trainer.epochs': '10', 'trainer.learning_rate': '0.001' }))).toEqual([
      { label: 'Epochs', value: '10' },
      { label: 'Learning rate', value: '0.001' },
    ]);
  });
});

describe('metrics', () => {
  it('groups them by the data they were measured on', () => {
    const groups = groupMetrics({
      'validation_metrics.overheating.accuracy': 0.9412,
      'train_metrics.overheating.loss': 0.123456,
      'test_metrics.combined.loss': 0.2,
      epoch_time: 3,
    });
    expect(groups.map((group) => group.split)).toEqual(['Training', 'Validation', 'Test', 'Other']);
    expect(groups[1].metrics).toEqual([{ name: 'overheating · accuracy', value: 0.9412 }]);
    expect(formatMetric(0.123456)).toBe('0.1235');
    expect(formatMetric(3)).toBe('3');
  });

  it('puts model.* in its own group with readable labels', () => {
    const groups = groupMetrics({
      'train_metrics.combined.loss': 0.5,
      'validation_metrics.combined.loss': 0.6,
      'test_metrics.combined.loss': 0.7,
      'validation_metrics.failure.accuracy': 0.9,
      'test_metrics.failure.accuracy': 0.8,
      'model.trainable_params': 100,
      'model.total_params': 120,
      'model.size_mb': 1.5,
      'model.other_thing': 2,
    });
    expect(groups.map((group) => group.split)).toEqual(['Training', 'Validation', 'Test', 'Model']);
    expect(groups[0].metrics).toEqual([{ name: 'combined · loss', value: 0.5 }]);
    expect(groups[1].metrics.map((m) => m.name)).toEqual(['combined · loss', 'failure · accuracy']);
    expect(groups[2].metrics.map((m) => m.name)).toEqual(['combined · loss', 'failure · accuracy']);
    expect(groups[3].metrics.map((m) => m.name)).toEqual(['other_thing', 'Size (MB)', 'Total parameters', 'Trainable parameters']);
  });

  it('spaces underscores only in the metric segment, keeping the feature name verbatim', () => {
    const groups = groupMetrics({
      'validation_metrics.motor_temp.mean_absolute_error': 1,
      'validation_metrics.failure.roc_auc': 2,
    });
    expect(groups[0].metrics.map((m) => m.name)).toEqual(['failure · roc auc', 'motor_temp · mean absolute error']);
    const [curve] = trainingCurveKeys({ 'train_metrics.motor_temp.mean_absolute_error': 1 });
    expect(curve).toEqual({
      id: 'motor_temp.mean_absolute_error',
      label: 'motor_temp · mean absolute error',
      keys: { Training: 'train_metrics.motor_temp.mean_absolute_error' },
    });
  });

  it('works for old runs with only model.* metrics', () => {
    const groups = groupMetrics({ 'model.size_mb': 2 });
    expect(groups).toEqual([{ split: 'Model', metrics: [{ name: 'Size (MB)', value: 2 }] }]);
  });
});

describe('training curves', () => {
  it('builds curves from the split metrics, omitting missing splits, combined loss first', () => {
    const curves = trainingCurveKeys({
      'train_metrics.failure.accuracy': 1,
      'validation_metrics.failure.accuracy': 1,
      'train_metrics.combined.loss': 1,
      'test_metrics.combined.loss': 1,
      'model.size_mb': 1,
    });
    expect(curves).toEqual([
      { id: 'combined.loss', label: 'combined · loss', keys: { Training: 'train_metrics.combined.loss', Test: 'test_metrics.combined.loss' } },
      {
        id: 'failure.accuracy',
        label: 'failure · accuracy',
        keys: { Training: 'train_metrics.failure.accuracy', Validation: 'validation_metrics.failure.accuracy' },
      },
    ]);
    expect(trainingCurveKeys({ 'model.size_mb': 1 })).toEqual([]);
  });

  it('aligns the splits by step, with null where one lacks a step', () => {
    const [curve] = trainingCurveKeys({ 'train_metrics.failure.loss': 1, 'validation_metrics.failure.loss': 1 });
    const frame = toEpochFrame(
      {
        'train_metrics.failure.loss': [
          { step: 0, value: 0.9, timestamp: 1 },
          { step: 1, value: 0.7, timestamp: 2 },
        ],
        'validation_metrics.failure.loss': [{ step: 1, value: 0.8, timestamp: 2 }],
      },
      curve
    );
    expect(frame.fields.map((field) => field.name)).toEqual(['Epoch', 'Training', 'Validation']);
    expect(Array.from(frame.fields[0].values)).toEqual([0, 1]);
    expect(Array.from(frame.fields[1].values)).toEqual([0.9, 0.7]);
    expect(Array.from(frame.fields[2].values)).toEqual([null, 0.8]);
  });
});

describe('predictions', () => {
  it('extracts every output with its confidence', () => {
    const answer = {
      model: 'model-pump',
      predictions: [{ overheating_predictions: true, overheating_probability: 0.87, level_predictions: 'high', level_probabilities: [0.1, 0.7, 0.2] }],
    };
    expect(parsePrediction(answer)).toEqual([
      [
        { output: 'overheating', value: true, confidence: 0.87 },
        { output: 'level', value: 'high', confidence: 0.7 },
      ],
    ]);
  });

  it('reads batches and regressions without confidence', () => {
    expect(parsePrediction({ results: [{ predictions: [{ power_predictions: 12.5 }] }, { predictions: [{ power_predictions: 13 }] }] })).toEqual([
      [{ output: 'power', value: 12.5, confidence: undefined }],
      [{ output: 'power', value: 13, confidence: undefined }],
    ]);
    expect(parsePrediction({ error: 'Model not available' })).toEqual([]);
  });
});

describe('runs with missing values', () => {
  it('formats a missing metric as a dash', () => {
    expect(formatMetric(undefined)).toBe(MISSING_VALUE);
    expect(formatMetric(null)).toBe(MISSING_VALUE);
    expect(formatMetric(NaN)).toBe(MISSING_VALUE);
    expect(formatMetric(0.123456)).toBe('0.1235');
  });

  it('has no duration while the run has no end time', () => {
    expect(formatRunDuration(1000, null)).toBeUndefined();
    expect(formatRunDuration(undefined, 5000)).toBeUndefined();
    expect(formatRunDuration(0, 5000)).toBeUndefined();
    expect(formatRunDuration(1000, 66000)).toBe('1m 5s');
  });
});
