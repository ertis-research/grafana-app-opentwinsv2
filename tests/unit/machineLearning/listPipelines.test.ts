import { of, throwError } from 'rxjs';
import { getBackendSrv } from '@grafana/runtime';
import { describeApiError } from 'services/baseClient';
import { inferencePipelinesService } from 'services/inferencePipelinesService';
import pluginJson from 'plugin.json';

jest.mock('@grafana/runtime', () => ({
  getBackendSrv: jest.fn(),
  getAppEvents: jest.fn(() => ({ publish: jest.fn() })),
}));

const PIPELINES_URL = `/api/plugin-proxy/${pluginJson.id}/inference-pipelines-api/api/v1/pipelines`;
const THING_ID = 'urn:inference-pipelines:machine-temperature-monitor';
const ENCODED_THING_ID = 'urn%3Ainference-pipelines%3Amachine-temperature-monitor';

const pipelineThing = (slug: string) => ({
  '@type': 'InferencePipeline',
  id: `urn:inference-pipelines:${slug}`,
  title: slug,
  properties: { cron_expression: { const: '* * * * *' }, ml_model: { const: 'model' }, target_events: { const: [] } },
});

describe('inference pipelines service', () => {
  const fetchMock = jest.fn();
  const lastRequest = () => fetchMock.mock.calls[fetchMock.mock.calls.length - 1][0] as Record<string, unknown>;

  beforeEach(() => {
    fetchMock.mockReset();
    (getBackendSrv as jest.Mock).mockReturnValue({ fetch: fetchMock });
  });

  describe('list', () => {
    it('maps the paginated response to camelCase and sends the paging params, with no trailing slash', async () => {
      fetchMock.mockReturnValue(
        of({
          data: {
            results: [pipelineThing('a'), pipelineThing('b')],
            pagination: { total_items: 12, total_pages: 6, current_page: 2, page_size: 2, has_next: true, has_prev: true },
          },
        })
      );
      const page = await inferencePipelinesService.listPipelines({ page: 2, pageSize: 2, search: 'pipe' });
      expect(page).toEqual({
        items: [pipelineThing('a'), pipelineThing('b')],
        totalCount: 12,
        currentPage: 2,
        pageSize: 2,
        totalPages: 6,
        hasNext: true,
        hasPrev: true,
      });
      expect(lastRequest()).toMatchObject({ url: PIPELINES_URL, method: 'GET', params: { page: 2, pageSize: 2, search: 'pipe' } });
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
      const page = await inferencePipelinesService.listPipelines();
      expect(page.items).toEqual([]);
      expect(page.totalPages).toBe(0);
      expect(page.hasNext).toBe(false);
    });
  });

  describe('routes', () => {
    it('encodes the Thing id in the path of every request on one pipeline', async () => {
      fetchMock.mockReturnValue(of({ data: pipelineThing('machine-temperature-monitor') }));
      await inferencePipelinesService.getPipeline(THING_ID);
      expect(lastRequest()).toMatchObject({ method: 'GET', url: `${PIPELINES_URL}/${ENCODED_THING_ID}` });

      await inferencePipelinesService.putPipeline(THING_ID, pipelineThing('machine-temperature-monitor') as never);
      expect(lastRequest()).toMatchObject({ method: 'PUT', url: `${PIPELINES_URL}/${ENCODED_THING_ID}` });

      await inferencePipelinesService.updateStatus(THING_ID, 'paused');
      expect(lastRequest()).toMatchObject({ method: 'PATCH', url: `${PIPELINES_URL}/${ENCODED_THING_ID}`, data: { status: 'paused' } });

      await inferencePipelinesService.deletePipeline(THING_ID);
      expect(lastRequest()).toMatchObject({ method: 'DELETE', url: `${PIPELINES_URL}/${ENCODED_THING_ID}` });
    });

    it('creates with POST on the base path and starts and lists runs under /runs', async () => {
      fetchMock.mockReturnValue(of({ data: {} }));
      await inferencePipelinesService.createPipeline(pipelineThing('a') as never);
      expect(lastRequest()).toMatchObject({ method: 'POST', url: PIPELINES_URL });

      await inferencePipelinesService.startRun(THING_ID);
      expect(lastRequest()).toMatchObject({ method: 'POST', url: `${PIPELINES_URL}/${ENCODED_THING_ID}/runs` });

      await inferencePipelinesService.getRuns(THING_ID);
      expect(lastRequest()).toMatchObject({ method: 'GET', url: `${PIPELINES_URL}/${ENCODED_THING_ID}/runs` });
    });

    it('never shows Grafana\'s own error toast: the pages report the failures', async () => {
      fetchMock.mockReturnValue(of({ data: {} }));
      await inferencePipelinesService.createPipeline(pipelineThing('a') as never);
      await inferencePipelinesService.putPipeline(THING_ID, pipelineThing('a') as never);
      await inferencePipelinesService.updateStatus(THING_ID, 'active');
      await inferencePipelinesService.startRun(THING_ID);
      await inferencePipelinesService.deletePipeline(THING_ID);
      expect(fetchMock.mock.calls.map(([options]) => (options as { showErrorAlert: boolean }).showErrorAlert)).toEqual([
        false, false, false, false, false,
      ]);
    });

    it('lets the error reach the caller', async () => {
      fetchMock.mockReturnValue(throwError(() => ({ status: 404, data: { detail: 'Pipeline not found' } })));
      await expect(inferencePipelinesService.getPipeline(THING_ID)).rejects.toMatchObject({ status: 404 });
    });
  });
});

describe('describeApiError', () => {
  it('shows a string detail as it is', () => {
    expect(describeApiError({ data: { detail: 'Model not found' } }, 'fallback')).toBe('Model not found');
  });

  it('lists the problems of a 422 detail, dropping the leading "body"', () => {
    const error = {
      status: 422,
      data: {
        detail: [
          { type: 'missing', loc: ['body', 'properties', 'cron_expression'], msg: 'Field required' },
          { type: 'value_error', loc: ['body'], msg: 'Value error, id does not match' },
          { type: 'string_type', loc: ['query', 'page'], msg: 'Input should be a valid string' },
        ],
      },
    };
    expect(describeApiError(error, 'fallback')).toBe(
      'properties.cron_expression: Field required\nValue error, id does not match\nquery.page: Input should be a valid string'
    );
  });

  it('falls back when the detail list has nothing readable', () => {
    expect(describeApiError({ data: { detail: [{}, null] } }, 'fallback')).toBe('fallback');
  });
});
