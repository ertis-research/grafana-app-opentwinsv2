import type { BadgeColor } from '@grafana/ui';
import type { Pod } from 'types/k8s.types';

/** How a connection is shown to people: a friendly label and the colour of its badge. */
export interface ConnectionRunStatus {
  label: string;
  color: BadgeColor;
}

export const CONNECTION_STATUS_STOPPED: ConnectionRunStatus = { label: 'Stopped', color: 'darkgrey' };
export const CONNECTION_STATUS_UNKNOWN: ConnectionRunStatus = { label: 'Unknown', color: 'darkgrey' };

/**
 * Status of a connection from the Kubernetes phase of its pod. A connection is a Benthos pod, so "no pod"
 * means nothing is collecting data, which reads as Stopped rather than as an error.
 */
export function toConnectionRunStatus(pod: Pod | null | undefined): ConnectionRunStatus {
  if (!pod) {
    return CONNECTION_STATUS_STOPPED;
  }
  // The API sends the phase as text, although the Pod type models it as an enum
  switch (String(pod.Phase)) {
    case 'Running':
      return { label: 'Running', color: 'green' };
    case 'Pending':
      return { label: 'Starting', color: 'blue' };
    case 'Failed':
      return { label: 'Failed', color: 'red' };
    case 'Succeeded':
      return CONNECTION_STATUS_STOPPED;
    default:
      return CONNECTION_STATUS_UNKNOWN;
  }
}
