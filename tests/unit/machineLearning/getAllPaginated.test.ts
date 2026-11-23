import { of } from 'rxjs';
import { getBackendSrv } from '@grafana/runtime';
import { mlService } from 'services/mlServices';
import { bentloyService } from 'services/bentloyService';

jest.mock('@grafana/runtime', () => ({
  getBackendSrv: jest.fn(),
  getAppEvents: jest.fn(() => ({ publish: jest.fn() })),
}));

describe('getAllRuns', () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    (getBackendSrv as jest.Mock).mockReturnValue({ fetch: fetchMock });
  });

  it('starts at page 1 and stops when has_next is false', async () => {
    fetchMock.mockImplementation((options: { params: { page: number } }) =>
      of({
        data: {
          results: [{ run_id: `run-${options.params.page}` }],
          pagination: { current_page: options.params.page, has_next: options.params.page < 2 },
        },
      })
    );
    const runs = await mlService.getAllRuns('exp-a');
    const pages = fetchMock.mock.calls.map((call) => (call[0] as { params: { page: number } }).params.page);
    expect(pages).toEqual([1, 2]);
    expect(runs.map((run) => run.id)).toEqual(['run-1', 'run-2']);
  });
});

describe('getAllModels', () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    (getBackendSrv as jest.Mock).mockReturnValue({ fetch: fetchMock });
  });

  it('starts at page 1 and stops when neither list has a next page', async () => {
    fetchMock.mockImplementation((options: { data: { page: number } }) => {
      const page = options.data.page;
      return of({
        data: {
          discovered_models: [{ service_name: `model-${page}` }],
          deploy_operations: [{ operation_id: `op-${page}` }],
          pagination: {
            discovered_models: { current_page: page, has_next: page < 2, has_previous: page > 1 },
            deploy_operations: { current_page: page, has_next: false, has_previous: page > 1 },
          },
        },
      });
    });
    const { deployed, ops } = await bentloyService.getAllModels();
    const pages = fetchMock.mock.calls.map((call) => (call[0] as { data: { page: number } }).data.page);
    expect(pages).toEqual([1, 2]);
    expect(deployed.items.map((item) => item.id)).toEqual(['model-1', 'model-2']);
    expect(ops.items.map((item) => item.id)).toEqual(['op-1', 'op-2']);
  });
});
