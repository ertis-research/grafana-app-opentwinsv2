import { of } from 'rxjs';
import { getBackendSrv } from '@grafana/runtime';
import { bentloyService } from 'services/bentloyService';

jest.mock('@grafana/runtime', () => ({
  getBackendSrv: jest.fn(),
  getAppEvents: jest.fn(() => ({ publish: jest.fn() })),
}));

describe('bentloy delete requests', () => {
  const fetchMock = jest.fn();
  const answer = (data: unknown) => fetchMock.mockReturnValue(of({ data }));

  beforeEach(() => {
    fetchMock.mockReset();
    (getBackendSrv as jest.Mock).mockReturnValue({ fetch: fetchMock });
  });

  it.each(['success', 'partial_success', 'error'] as const)('deleteModel returns the %s result and sends the service name', async (status) => {
    answer({ status, message: 'text' });
    const result = await bentloyService.deleteModel('bentloy-model-churn');
    expect(result).toEqual({ status, message: 'text' });
    expect(fetchMock.mock.calls[0][0].data).toEqual({ service_name: 'bentloy-model-churn' });
    expect(fetchMock.mock.calls[0][0].url).toContain('/delete_model');
  });

  it('deleteModel rejects an empty name without calling Bentloy', async () => {
    await expect(bentloyService.deleteModel('')).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('deleteOperation returns pending deletion and sends the operation id', async () => {
    answer({ status: 'pending deletion' });
    const result = await bentloyService.deleteOperation('op-1');
    expect(result).toEqual({ status: 'pending deletion' });
    expect(fetchMock.mock.calls[0][0].data).toEqual({ operation_id: 'op-1' });
    expect(fetchMock.mock.calls[0][0].url).toContain('/delete_operation');
  });

  it('deleteOperation returns the error message for an unknown operation', async () => {
    answer({ status: 'error', message: 'Operation op-9 not found.' });
    expect(await bentloyService.deleteOperation('op-9')).toEqual({ status: 'error', message: 'Operation op-9 not found.' });
  });
});
