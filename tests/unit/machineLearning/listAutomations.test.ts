import { of } from 'rxjs';
import { getBackendSrv } from '@grafana/runtime';
import { inferencePipelinesService } from 'services/inferencePipelinesService';

jest.mock('@grafana/runtime', () => ({
  getBackendSrv: jest.fn(),
  getAppEvents: jest.fn(() => ({ publish: jest.fn() })),
}));

const pipeline = (id: number) => ({
  id,
  name: `pipeline-${id}`,
  status: 'active',
  cron: '* * * * *',
  source_things: {},
  ml_model: 'model',
  target_events: [],
});

describe('inference pipelines automations list', () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    (getBackendSrv as jest.Mock).mockReturnValue({ fetch: fetchMock });
  });

  it('maps the paginated response to camelCase and sends the paging params', async () => {
    fetchMock.mockReturnValue(
      of({
        data: {
          results: [pipeline(1), pipeline(2)],
          pagination: { total_items: 12, total_pages: 6, current_page: 2, page_size: 2, has_next: true, has_prev: true },
        },
      })
    );
    const page = await inferencePipelinesService.listAutomations({ page: 2, pageSize: 2, search: 'pipe' });
    expect(page).toEqual({
      items: [pipeline(1), pipeline(2)],
      totalCount: 12,
      currentPage: 2,
      pageSize: 2,
      totalPages: 6,
      hasNext: true,
      hasPrev: true,
    });
    expect((fetchMock.mock.calls[0][0] as { params: unknown }).params).toEqual({ page: 2, pageSize: 2, search: 'pipe' });
  });

  it('reports zero pages for an empty result', async () => {
    fetchMock.mockReturnValue(
      of({
        data: {
          results: [],
          pagination: { total_items: 0, total_pages: 0, current_page: 1, page_size: 10, has_next: false, has_prev: false },
        },
      })
    );
    const page = await inferencePipelinesService.listAutomations();
    expect(page.items).toEqual([]);
    expect(page.totalPages).toBe(0);
    expect(page.hasNext).toBe(false);
  });
});
