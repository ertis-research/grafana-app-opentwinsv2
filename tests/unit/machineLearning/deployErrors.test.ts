import { of } from 'rxjs';
import { getBackendSrv } from '@grafana/runtime';
import { bentloyService, parseDeployError, validateDeployName } from 'services/bentloyService';

jest.mock('@grafana/runtime', () => ({
  getBackendSrv: jest.fn(),
  getAppEvents: jest.fn(() => ({ publish: jest.fn() })),
}));

describe('parseDeployError', () => {
  it('detects a name already in use from the conflict field', () => {
    const err = {
      status: 409,
      data: { error: 'x', detail: 'd', conflict: 'exists', resource_name: 'bentloy-model-a', run_id: 'r1', experiment_name: 'exp' },
    };
    expect(parseDeployError(err)).toEqual({
      kind: 'nameInUse',
      resourceName: 'bentloy-model-a',
      runId: 'r1',
      experimentName: 'exp',
      detail: 'd',
    });
  });

  it('keeps run and experiment undefined when Bentloy sends null', () => {
    const result = parseDeployError({ status: 409, data: { conflict: 'exists', resource_name: 'bentloy-model-a', run_id: null, experiment_name: null } });
    expect(result).toMatchObject({ kind: 'nameInUse', runId: undefined, experimentName: undefined });
  });

  it('detects an operation in progress', () => {
    const err = { status: 409, data: { detail: 'd', conflict: 'in_progress', resource_name: 'bentloy-model-a', operation_id: 'op1', status: 'building' } };
    expect(parseDeployError(err)).toEqual({ kind: 'inProgress', resourceName: 'bentloy-model-a', operationId: 'op1', status: 'building', detail: 'd' });
  });

  it('detects an invalid name', () => {
    const err = { status: 400, data: { detail: 'd', invalid_field: 'deployed_name', max_length: 49 } };
    expect(parseDeployError(err)).toEqual({ kind: 'invalidName', maxLength: 49, detail: 'd' });
  });

  it('detects that Kubernetes could not be checked', () => {
    expect(parseDeployError({ status: 503, data: { detail: 'k8s down' } })).toEqual({ kind: 'unavailable', detail: 'k8s down' });
  });

  it('does not classify by the detail text or an unrelated 409/400', () => {
    expect(parseDeployError({ status: 409, data: { detail: 'already exists' } }).kind).toBe('other');
    expect(parseDeployError({ status: 400, data: { invalid_field: 'other' } }).kind).toBe('other');
  });

  it('falls back to the described message for other errors', () => {
    expect(parseDeployError({ status: 500, data: { message: 'boom' } })).toEqual({ kind: 'other', message: 'boom' });
    expect(parseDeployError(new Error('network'))).toEqual({ kind: 'other', message: 'network' });
  });
});

describe('validateDeployName', () => {
  it('accepts a usable name', () => {
    expect(validateDeployName('Churn Model v2')).toBeUndefined();
  });

  it('rejects empty and symbol-only names', () => {
    expect(validateDeployName('   ')).toBeDefined();
    expect(validateDeployName('---')).toBeDefined();
  });

  it('does not limit the length: only the gateway knows it', () => {
    expect(validateDeployName('a'.repeat(200))).toBeUndefined();
  });
});

describe('postDeploy overwrite', () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockReturnValue(of({ data: {} }));
    (getBackendSrv as jest.Mock).mockReturnValue({ fetch: fetchMock });
  });

  it('defaults to not overwriting', async () => {
    await bentloyService.postDeploy('churn', 'run1', 'exp');
    expect(fetchMock.mock.calls[0][0].data.overwrite).toBe(false);
  });

  it('sends overwrite when asked', async () => {
    await bentloyService.postDeploy('churn', 'run1', 'exp', { overwrite: true });
    expect(fetchMock.mock.calls[0][0].data.overwrite).toBe(true);
  });
});
