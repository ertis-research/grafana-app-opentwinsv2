import { BaseApiClient, describeApiError } from 'services/baseClient';

jest.mock('@grafana/runtime', () => ({
  getBackendSrv: jest.fn(),
  getAppEvents: jest.fn(() => ({ publish: jest.fn() })),
}));

/** Exposes the protected native-fetch helper. */
class TestClient extends BaseApiClient {
  call<T>(signal?: AbortSignal) {
    return this.requestWithNativeFetch<T>('POST', '/query', undefined, undefined, undefined, signal);
  }
}

const fakeResponse = (status: number, body: string) => ({
  ok: status >= 200 && status < 300,
  status,
  text: jest.fn().mockResolvedValue(body),
});

describe('requestWithNativeFetch', () => {
  const client = new TestClient();
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('returns undefined on 204', async () => {
    fetchMock.mockResolvedValue(fakeResponse(204, ''));
    await expect(client.call()).resolves.toBeUndefined();
  });

  it('returns undefined on a 200 with an empty or blank body', async () => {
    fetchMock.mockResolvedValue(fakeResponse(200, '  \n'));
    await expect(client.call()).resolves.toBeUndefined();
  });

  it('parses a valid JSON body', async () => {
    fetchMock.mockResolvedValue(fakeResponse(200, '[{"s":"a"}]'));
    await expect(client.call()).resolves.toEqual([{ s: 'a' }]);
  });

  it('throws a readable error on a malformed JSON body, keeping the parse error as cause', async () => {
    fetchMock.mockResolvedValue(fakeResponse(200, '{not json'));
    const error = await client.call().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe('The server returned a response that could not be read. Check that the OpenTwins API is working correctly.');
    expect((error as Error).cause).toBeInstanceOf(SyntaxError);
    expect(error).toMatchObject({ status: 200 });
    // What the UI shows: the readable message, not the unreadable body
    expect(describeApiError(error, 'fallback')).toBe((error as Error).message);
  });

  it('throws an error with status and parsed data on a non-ok response', async () => {
    const problem = { title: 'One or more validation errors occurred.', errors: { stringQuery: ['The stringQuery field is required.'] } };
    fetchMock.mockResolvedValue(fakeResponse(400, JSON.stringify(problem)));
    const error = await client.call().catch((e: unknown) => e as { status: number; data: unknown });
    expect(error).toMatchObject({ status: 400, data: problem });
    expect(describeApiError(error, 'fallback')).toBe('The stringQuery field is required.');
  });
});

describe('describeApiError stack trace stripping', () => {
  const trace = 'Bad thing:\nSystem.InvalidOperationException: Something broke\n   at Foo.Bar(String x)\n   at Baz.Qux() in /src/Qux.cs:line 7';

  it('strips frames and the exception type prefix from a string body', () => {
    expect(describeApiError({ data: trace }, 'fallback')).toBe('Bad thing:\nSomething broke');
  });

  it('strips frames from data.message', () => {
    expect(describeApiError({ data: { message: trace } }, 'fallback')).toBe('Bad thing:\nSomething broke');
  });

  it('leaves a normal message unchanged', () => {
    expect(describeApiError({ data: 'Thing "at home" not found.\nTry again' }, 'fallback')).toBe('Thing "at home" not found.\nTry again');
  });

  it('never returns an empty string', () => {
    expect(describeApiError({ data: '   at Foo.Bar()' }, 'fallback')).toBe('   at Foo.Bar()');
    expect(describeApiError({}, 'fallback')).toBe('fallback');
  });
});
