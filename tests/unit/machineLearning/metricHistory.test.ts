import { of } from 'rxjs';
import { getBackendSrv } from '@grafana/runtime';
import { mlService } from 'services/mlServices';

jest.mock('@grafana/runtime', () => ({
  getBackendSrv: jest.fn(),
  getAppEvents: jest.fn(() => ({ publish: jest.fn() })),
}));

const requestedKeys = (url: string): string[] =>
  (url.split('?')[1] ?? '')
    .split('&')
    .filter(Boolean)
    .map((pair) => decodeURIComponent(pair.replace('keys=', '')));

describe('getRunMetricHistory', () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    // Echo one point per requested key, like kMLOps does
    fetchMock.mockImplementation((options: { url: string }) => {
      const metrics: Record<string, Array<{ step: number; value: number }>> = {};
      for (const key of requestedKeys(options.url)) {
        metrics[key] = [{ step: 0, value: 1 }];
      }
      return of({ data: { run_id: 'r1', metrics } });
    });
    (getBackendSrv as jest.Mock).mockReturnValue({ fetch: fetchMock });
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('splits 230 keys (with duplicates) into requests of at most 100 distinct keys and merges them', async () => {
    const distinct = Array.from({ length: 230 }, (_, i) => `train_metrics.out${i}.loss`);
    const result = await mlService.getRunMetricHistory('exp', 'r1', [...distinct, ...distinct.slice(0, 20)]);

    expect(fetchMock).toHaveBeenCalledTimes(3);
    const chunks = fetchMock.mock.calls.map(([options]) => requestedKeys(options.url));
    chunks.forEach((chunk) => {
      expect(chunk.length).toBeLessThanOrEqual(100);
      expect(new Set(chunk).size).toBe(chunk.length);
    });
    expect(chunks.flat().sort()).toEqual([...distinct].sort());
    expect(Object.keys(result).sort()).toEqual([...distinct].sort());
  });

  it('sends a single request without keys when none are given', async () => {
    await mlService.getRunMetricHistory('exp', 'r1', []);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0].url).not.toContain('keys=');
  });
});
