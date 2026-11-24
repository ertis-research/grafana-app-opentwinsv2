import { of, throwError } from 'rxjs';
import { getBackendSrv } from '@grafana/runtime';
import { isNotFound } from 'services/baseClient';
import { bentloyService } from 'services/bentloyService';

jest.mock('@grafana/runtime', () => ({
  getBackendSrv: jest.fn(),
  getAppEvents: jest.fn(() => ({ publish: jest.fn() })),
}));

describe('bentloy log requests', () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    (getBackendSrv as jest.Mock).mockReturnValue({ fetch: fetchMock });
  });

  describe('getDeploymentLogs', () => {
    it('posts snake_case fields with 500 tail lines by default and no Grafana alert', async () => {
      fetchMock.mockReturnValue(of({ data: {} }));
      await bentloyService.getDeploymentLogs('bentloy-model-churn');
      const options = fetchMock.mock.calls[0][0];
      expect(options.url).toMatch(/\/bentloy-api\/deployment_logs$/);
      expect(options.method).toBe('POST');
      expect(options.data).toEqual({ service_name: 'bentloy-model-churn', tail_lines: 500, previous: false });
      expect(options.showErrorAlert).toBe(false);
    });

    it('sends the given tail lines and previous flag', async () => {
      fetchMock.mockReturnValue(of({ data: {} }));
      await bentloyService.getDeploymentLogs('svc', { tailLines: 50, previous: true });
      expect(fetchMock.mock.calls[0][0].data).toEqual({ service_name: 'svc', tail_lines: 50, previous: true });
    });

    it('maps the response to camelCase', async () => {
      fetchMock.mockReturnValue(
        of({
          data: {
            service_name: 'svc',
            pod_name: 'svc-abc',
            pod_phase: 'Running',
            container_ready: true,
            restart_count: 2,
            available: true,
            reason: null,
            logs: 'line 1',
          },
        })
      );
      await expect(bentloyService.getDeploymentLogs('svc')).resolves.toEqual({
        serviceName: 'svc',
        podName: 'svc-abc',
        podPhase: 'Running',
        containerReady: true,
        restartCount: 2,
        available: true,
        reason: null,
        logs: 'line 1',
      });
    });

    it('surfaces a 404 so callers can stop polling', async () => {
      fetchMock.mockReturnValue(throwError(() => ({ status: 404, data: { error: 'not found', detail: 'unknown service' } })));
      const failure = await bentloyService.getDeploymentLogs('missing').catch((err) => err);
      expect(isNotFound(failure)).toBe(true);
      // A polled call is never retried: the next poll is the retry
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('getBuildLogs', () => {
    it('posts snake_case fields with 500 tail lines by default and no Grafana alert', async () => {
      fetchMock.mockReturnValue(of({ data: {} }));
      await bentloyService.getBuildLogs('op-1');
      const options = fetchMock.mock.calls[0][0];
      expect(options.url).toMatch(/\/bentloy-api\/build_logs$/);
      expect(options.method).toBe('POST');
      expect(options.data).toEqual({ operation_id: 'op-1', tail_lines: 500 });
      expect(options.showErrorAlert).toBe(false);
    });

    it('maps the response to camelCase', async () => {
      fetchMock.mockReturnValue(
        of({
          data: {
            operation_id: 'op-1',
            job_name: 'build-op-1',
            pod_name: 'build-op-1-xyz',
            pod_phase: 'Running',
            step: 'kaniko_push',
            available: true,
            reason: null,
            logs: '===== kaniko =====\npushing',
          },
        })
      );
      await expect(bentloyService.getBuildLogs('op-1')).resolves.toEqual({
        operationId: 'op-1',
        jobName: 'build-op-1',
        podName: 'build-op-1-xyz',
        podPhase: 'Running',
        step: 'kaniko_push',
        available: true,
        reason: null,
        logs: '===== kaniko =====\npushing',
      });
    });

    it('surfaces a 404 so callers can stop polling', async () => {
      fetchMock.mockReturnValue(throwError(() => ({ status: 404, data: { error: 'not found', detail: 'unknown operation' } })));
      const failure = await bentloyService.getBuildLogs('gone').catch((err) => err);
      expect(isNotFound(failure)).toBe(true);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });
});
