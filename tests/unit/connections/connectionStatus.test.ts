import { toConnectionRunStatus } from 'pages/connections/connectionStatus';
import type { Pod } from 'types/k8s.types';

/** The API sends the phase as text, which the Pod type models as an enum. */
const podInPhase = (phase: string) => ({ Phase: phase }) as unknown as Pod;

describe('toConnectionRunStatus', () => {
  it('maps the pod phases to friendly labels', () => {
    expect(toConnectionRunStatus(podInPhase('Running'))).toEqual({ label: 'Running', color: 'green' });
    expect(toConnectionRunStatus(podInPhase('Pending'))).toEqual({ label: 'Starting', color: 'blue' });
    expect(toConnectionRunStatus(podInPhase('Failed'))).toEqual({ label: 'Failed', color: 'red' });
    expect(toConnectionRunStatus(podInPhase('Succeeded')).label).toBe('Stopped');
  });

  it('reads a connection without a pod as stopped', () => {
    expect(toConnectionRunStatus(null).label).toBe('Stopped');
    expect(toConnectionRunStatus(undefined).label).toBe('Stopped');
  });

  it('does not guess for any other phase', () => {
    expect(toConnectionRunStatus(podInPhase('Unknown')).label).toBe('Unknown');
    expect(toConnectionRunStatus(podInPhase('Whatever')).label).toBe('Unknown');
  });
});
