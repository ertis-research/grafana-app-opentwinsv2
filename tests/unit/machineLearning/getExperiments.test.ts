import { of } from 'rxjs';
import { getBackendSrv } from '@grafana/runtime';
import { mlService } from 'services/mlServices';

jest.mock('@grafana/runtime', () => ({
  getBackendSrv: jest.fn(),
  getAppEvents: jest.fn(() => ({ publish: jest.fn() })),
}));

describe('getExperiments', () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockReturnValue(
      of({
        data: {
          results: [{ experiment_name: 'exp-a', model_type: 'ludwig' }],
          pagination: { total_items: 24, total_pages: 2, current_page: 1, page_size: 20, has_next: true, has_prev: false },
        },
      })
    );
    (getBackendSrv as jest.Mock).mockReturnValue({ fetch: fetchMock });
  });

  afterEach(() => jest.restoreAllMocks());

  it('sends the 1-based scene page to kMLOps as is', async () => {
    await mlService.getExperiments({ page: 1, pageSize: 20, search: '' });
    const { params } = fetchMock.mock.calls[0][0] as { params: { page: number } };
    expect(params.page).toBe(1);
  });

  it('maps pagination to PaginatedList fields including hasNext', async () => {
    const result = await mlService.getExperiments({ page: 2, pageSize: 20 });
    const { params } = fetchMock.mock.calls[0][0] as { params: { page: number } };
    expect(params.page).toBe(2);
    expect(result).toMatchObject({
      totalCount: 24,
      totalPages: 2,
      currentPage: 1,
      pageSize: 20,
      hasNext: true,
    });
    expect(result.items[0].id).toBe('exp-a');
  });
});
