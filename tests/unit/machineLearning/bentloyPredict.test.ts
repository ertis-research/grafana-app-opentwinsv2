import { of } from 'rxjs';
import { getBackendSrv } from '@grafana/runtime';
import { bentloyService, DeployedModel } from 'services/bentloyService';

jest.mock('@grafana/runtime', () => ({
  getBackendSrv: jest.fn(),
  getAppEvents: jest.fn(() => ({ publish: jest.fn() })),
}));

const deployment: DeployedModel = {
  id: 'bentloy-model-churn-model-v2',
  serviceName: 'bentloy-model-churn-model-v2',
  modelSlug: 'churn-model-v2',
  inferredModelName: 'churn_model_v2',
  baseUrl: 'http://svc',
  predictEndpoint: 'http://svc/predict',
} as DeployedModel;

describe('bentloy predict requests', () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockReturnValue(of({ data: {} }));
    (getBackendSrv as jest.Mock).mockReturnValue({ fetch: fetchMock });
  });

  it('postPredict sends the inferred model name, not the service name', async () => {
    await bentloyService.postPredict(deployment, { a: 1 });
    const body = fetchMock.mock.calls[0][0].data;
    expect(body.model_name).toBe('churn_model_v2');
    expect(body.model_url).toBe('http://svc/predict');
  });

  it('postBatchPredict sends the inferred model name in every request', async () => {
    await bentloyService.postBatchPredict(deployment, [{ a: 1 }, { a: 2 }]);
    const body = fetchMock.mock.calls[0][0].data;
    expect(body.requests.map((r: { model_name: string }) => r.model_name)).toEqual(['churn_model_v2', 'churn_model_v2']);
  });
});
