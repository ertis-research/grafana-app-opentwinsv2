import { MAX_TRANSIENT_RETRIES, retryDelayMs, shouldRetryRequest } from 'services/transientRetry';

describe('shouldRetryRequest', () => {
  it.each([502, 503, 504])('retries a GET that failed with %i', (status) => {
    expect(shouldRetryRequest({ method: 'GET', status, retriesDone: 0 })).toBe(true);
  });

  it('does not retry other statuses or errors without status', () => {
    expect(shouldRetryRequest({ method: 'GET', status: 500, retriesDone: 0 })).toBe(false);
    expect(shouldRetryRequest({ method: 'GET', status: 404, retriesDone: 0 })).toBe(false);
    expect(shouldRetryRequest({ method: 'GET', status: undefined, retriesDone: 0 })).toBe(false);
  });

  it('retries non-GET requests only when the caller opted in', () => {
    expect(shouldRetryRequest({ method: 'POST', status: 502, retriesDone: 0 })).toBe(false);
    expect(shouldRetryRequest({ method: 'POST', status: 502, retriesDone: 0, retryTransientErrors: false })).toBe(false);
    expect(shouldRetryRequest({ method: 'POST', status: 502, retriesDone: 0, retryTransientErrors: true })).toBe(true);
  });

  it('stops after the maximum number of retries', () => {
    expect(MAX_TRANSIENT_RETRIES).toBe(2);
    expect(shouldRetryRequest({ method: 'GET', status: 502, retriesDone: 1 })).toBe(true);
    expect(shouldRetryRequest({ method: 'GET', status: 502, retriesDone: 2 })).toBe(false);
  });

  it('does not retry an aborted request', () => {
    expect(shouldRetryRequest({ method: 'GET', status: 502, retriesDone: 0, aborted: true })).toBe(false);
  });
});

describe('retryDelayMs', () => {
  it('backs off 300 ms then 800 ms', () => {
    expect(retryDelayMs(0)).toBe(300);
    expect(retryDelayMs(1)).toBe(800);
  });
});
