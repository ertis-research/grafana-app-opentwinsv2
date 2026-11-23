import { isExperimentTrainingActive, isTrainingActive, staleLogsNote, trainingStatusBadge } from 'pages/machineLearning/models/list/modelLifecycle';

describe('training logs helpers', () => {
  it('polls only while the training is in progress', () => {
    expect(['queued', 'launching_job', 'training'].every(isTrainingActive)).toBe(true);
    expect(['completed', 'failed', 'cancelled', undefined].some(isTrainingActive)).toBe(false);
  });

  it('recognizes an active training from the kMLOps status of the experiment', () => {
    expect(['queued', 'launching_job', 'training'].every(isExperimentTrainingActive)).toBe(true);
    expect(['completed', 'failed', 'cancelled'].some(isExperimentTrainingActive)).toBe(false);
    expect(isExperimentTrainingActive(undefined)).toBe(false);
  });

  it('describes a status in plain words', () => {
    expect(trainingStatusBadge('failed')).toEqual({ label: 'Failed', tone: 'error' });
    expect(trainingStatusBadge('launching_job').label).toBe('Starting');
  });

  it('explains logs that are no longer available', () => {
    expect(staleLogsNote('The training pod no longer exists; its logs are not kept.')).toMatch(/last logs received/);
    expect(staleLogsNote('Kubernetes is unreachable')).toBe('Kubernetes is unreachable');
  });

  it('only claims the pod is gone when it is', () => {
    expect(staleLogsNote(null, true)).toMatch(/pod no longer exists/);
    expect(staleLogsNote(null, false)).toBe('Training finished. These are the last logs received.');
  });
});
