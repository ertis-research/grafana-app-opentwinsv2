import { formatMetric, groupMetrics, parseLoggedValue, parsePrediction, runFeatures, trainingSettings } from 'pages/machineLearning/models/list/ludwigRun';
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
