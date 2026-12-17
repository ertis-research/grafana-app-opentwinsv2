// src/services/BaseApiClient.ts
import { AppEvents } from '@grafana/data';
import { getAppEvents, getBackendSrv } from '@grafana/runtime';
import { retryDelayMs, shouldRetryRequest } from './transientRetry';
import pluginJson from '../plugin.json';
import { fromEvent, lastValueFrom, takeUntil } from 'rxjs';

/** Whether a BackendSrv / fetch error is an HTTP 404. */
export const isNotFound = (err: unknown): boolean => (err as { status?: number } | undefined)?.status === 404;

/**
 * Readable lines of a FastAPI 422 `detail`, which is a list of `{ loc, msg }`: "properties.cron_expression.const:
 * Field required". The leading "body" of `loc` only says where the body went, so it is dropped.
 */
function describeValidationDetail(detail: unknown[]): string | undefined {
    const lines = detail
        .map((item) => {
            if (typeof item === 'string') {
                return item;
            }
            const { loc, msg } = (item ?? {}) as { loc?: unknown; msg?: unknown };
            if (typeof msg !== 'string') {
                return undefined;
            }
            const path = (Array.isArray(loc) ? loc : []).filter((part, index) => !(index === 0 && part === 'body')).join('.');
            return path ? `${path}: ${msg}` : msg;
        })
        .filter((line): line is string => Boolean(line));
    return lines.length > 0 ? lines.join('\n') : undefined;
}

/**
 * Removes .NET stack traces from a server message so the UI shows the reason, not the internals: drops the first
 * "   at Namespace.Type.Method(...)" frame line and everything after it, and the leading
 * "Namespace.XxxException: " prefix of each remaining line. Returns the original text when nothing readable is left.
 */
export function stripStackTrace(message: string): string {
    const lines = message.split('\n');
    const firstFrameIndex = lines.findIndex((line) => /^\s*at\s/.test(line));
    const readableLines = (firstFrameIndex === -1 ? lines : lines.slice(0, firstFrameIndex)).map((line) =>
        line.replace(/^[\w.]+Exception:\s*/, '')
    );
    const cleaned = readableLines.join('\n').trim();
    return cleaned || message;
}

/** Message for a 403 from the plugin proxy, which rejects the route when the org role is below its `reqRole`. */
export const PERMISSION_DENIED_MESSAGE = "You don't have permission to perform this action (Editor role required).";

/**
 * Extracts the most useful message from a BackendSrv / fetch error. A 403 is reported as a missing role because the
 * proxy answers it with a body ("plugin proxy route access denied") that tells the user nothing.
 */
export function describeApiError(error: any, fallback: string): string {
    if (error?.status === 403) {
        return PERMISSION_DENIED_MESSAGE;
    }
    if (typeof error?.data === 'string' && error.data.trim()) {
        return stripStackTrace(error.data);
    }
    // FastAPI services (e.g. inference pipelines) report the reason as a string `detail`, or as a list for a 422
    const detail = error?.data?.detail;
    const fastApiDetail = typeof detail === 'string' ? detail : Array.isArray(detail) ? describeValidationDetail(detail) : undefined;
    const message: unknown =
        error?.data?.message || fastApiDetail || describeProblemDetailsErrors(error?.data?.errors) || error?.data?.title || error?.message;
    return typeof message === 'string' && message ? stripStackTrace(message) : fallback;
}

/**
 * Readable lines of an ASP.NET ProblemDetails `errors` map (`{ field: [messages] }`), e.g.
 * "The stringQuery field is required." Preferred over the generic `title` ("One or more validation errors occurred.").
 */
function describeProblemDetailsErrors(errors: unknown): string | undefined {
    if (!errors || typeof errors !== 'object' || Array.isArray(errors)) {
        return undefined;
    }
    const lines = Object.values(errors as Record<string, unknown>)
        .flatMap((messages) => (Array.isArray(messages) ? messages : [messages]))
        .filter((line): line is string => typeof line === 'string' && line.trim() !== '');
    return lines.length > 0 ? lines.join('\n') : undefined;
}

function isAbortError(error: any): boolean {
    return error?.name === 'AbortError' || error?.name === 'CanceledError';
}

/** Resolves after `ms`, or right away when `signal` is (or gets) aborted. */
function waitUnlessAborted(ms: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
        if (signal?.aborted) {
            resolve();
            return;
        }
        const onAbort = () => {
            clearTimeout(timer);
            resolve();
        };
        const timer = setTimeout(() => {
            signal?.removeEventListener('abort', onAbort);
            resolve();
        }, ms);
        signal?.addEventListener('abort', onAbort, { once: true });
    });
}

export class BaseApiClient {
    protected readonly proxyBaseUrl: string;

    constructor(proxyPath = 'api') {
        this.proxyBaseUrl = `/api/plugin-proxy/${pluginJson.id}/${proxyPath}`;
    }

    /**
     * Método central que maneja todas las peticiones HTTP a través del proxy.
     * Utiliza el genérico <T> para saber qué tipo de dato va a devolver.
     * @param showErrorAlert `false` when the caller shows the failure itself (Grafana shows a toast otherwise).
     * @param retryTransientErrors opt-in to repeat a non-GET request on 502/503/504. Only for read-only calls:
     * GETs are always retried, but repeating a state-changing POST could execute it twice.
     */
    protected async request<T>(
        method: string,
        endpoint: string,
        data?: any,
        params?: any,
        headers?: Record<string, string | undefined>,
        signal?: AbortSignal,
        showErrorAlert = true,
        retryTransientErrors = false
    ): Promise<T> {
        for (let retriesDone = 0; ; retriesDone++) {
            // Whether a failure of this attempt could still be retried: if so, its toast is held back
            const mayRetry = shouldRetryRequest({ method, status: 502, retriesDone, retryTransientErrors, aborted: signal?.aborted });
            try {
                return await this.requestOnce<T>(method, endpoint, data, params, headers, signal, showErrorAlert && !mayRetry);
            } catch (error: any) {
                const willRetry = shouldRetryRequest({
                    method,
                    status: error?.status,
                    retriesDone,
                    retryTransientErrors,
                    aborted: signal?.aborted,
                });
                if (!willRetry) {
                    // The toast was suppressed on the assumption of a retry: show it now ourselves
                    if (mayRetry && showErrorAlert && !isAbortError(error)) {
                        getAppEvents().publish({
                            type: AppEvents.alertError.name,
                            payload: [describeApiError(error, 'Request failed')],
                        });
                    }
                    if (!isAbortError(error)) {
                        console.error(`[API Error] ${method} ${endpoint}:`, error);
                    }
                    throw error;
                }
                await waitUnlessAborted(retryDelayMs(retriesDone), signal);
                if (signal?.aborted) {
                    throw new DOMException('Request aborted', 'AbortError');
                }
            }
        }
    }

    /** A single attempt; errors are thrown without logging so `request` can decide whether to retry. */
    private async requestOnce<T>(
        method: string,
        endpoint: string,
        data: any,
        params: any,
        headers: Record<string, string | undefined> | undefined,
        signal: AbortSignal | undefined,
        showErrorAlert: boolean
    ): Promise<T> {
        {
            const options: any = {
                url: `${this.proxyBaseUrl}${endpoint}`,
                method,
                data,
                params,
                showErrorAlert,
            };
            if (headers) {
                options.headers = headers;
            }
            console.log('Request options:', options); // Debug
            if (signal?.aborted) {
                throw new DOMException('Request aborted', 'AbortError');
            }
            const responseObservable = getBackendSrv().fetch(options);
            // Cancel by unsubscribing instead of passing `abortSignal` to BackendSrv: the latter
            // treats the abort as a failed request and shows its error message to the user.
            const result = await lastValueFrom(
                signal ? responseObservable.pipe(takeUntil(fromEvent(signal, 'abort'))) : responseObservable,
                { defaultValue: undefined }
            );
            if (!result) {
                throw new DOMException('Request aborted', 'AbortError');
            }
            return result.data as T
        }
    }

    protected get<T>(endpoint: string, params?: Record<string, any>, headers?: Record<string, string | undefined>, signal?: AbortSignal, showErrorAlert?: boolean): Promise<T> {
        return this.request<T>('GET', endpoint, undefined, params, headers, signal, showErrorAlert);
    }

    protected post<T>(endpoint: string, data?: any, headers?: Record<string, string | undefined>, signal?: AbortSignal): Promise<T> {
        return this.request<T>('POST', endpoint, data, undefined, headers, signal);
    }

    protected put<T>(endpoint: string, data?: any, headers?: Record<string, string | undefined>, signal?: AbortSignal): Promise<T> {
        return this.request<T>('PUT', endpoint, data, undefined, headers, signal);
    }

    protected delete<T>(endpoint: string, data?: any, headers?: Record<string, string | undefined>, signal?: AbortSignal) {
        return this.request<T>('DELETE', endpoint, data, undefined, headers, signal);
    }

    /**
     * GETs a non-JSON body (e.g. Turtle or N-Quads exports) as raw text.
     * Uses native fetch because BackendSrv always tries to parse the response as JSON.
     */
    protected async getText(endpoint: string, signal?: AbortSignal): Promise<string> {
        const response = await fetch(`${this.proxyBaseUrl}${endpoint}`, { method: 'GET', signal });
        if (!response.ok) {
            const errorText = await response.text();
            throw Object.assign(new Error(`Error ${response.status}: ${errorText}`), { status: response.status });
        }
        return response.text();
    }

    protected async requestWithNativeFetch<T>(
        method: string,
        endpoint: string,
        data?: any,
        params?: any,
        headers?: Record<string, string | undefined>,
        signal?: AbortSignal
    ): Promise<T> {
        try {
            let url = `${this.proxyBaseUrl}${endpoint}`;

            if (params && Object.keys(params).length > 0) {
                const queryParams = new URLSearchParams();
                
                Object.entries(params).forEach(([key, value]) => {
                    // Evitamos añadir parámetros que sean undefined o null
                    if (value !== undefined && value !== null) {
                        queryParams.append(key, String(value));
                    }
                });

                // Añadimos el string resultante a la URL
                const queryString = queryParams.toString();
                if (queryString) {
                    url += `?${queryString}`;
                }
            }

            const fetchOptions: RequestInit = {
                method: method,
                body: data,
                signal: signal,
            };

            if (headers) {
                fetchOptions.headers = headers as Record<string, string>;
            }

            const response = await fetch(url, fetchOptions);

            if (!response.ok) {
                const errorText = await response.text();
                // Same shape as a BackendSrv error (`status`, `data`) so callers can tell 409 from 422
                // and `describeApiError` can show the server's `detail`
                let errorData: unknown = errorText;
                try {
                    errorData = JSON.parse(errorText);
                } catch {
                    // Not JSON: keep the text
                }
                throw Object.assign(new Error(`Error ${response.status}: ${errorText}`), { status: response.status, data: errorData });
            }
            // Some endpoints (e.g. a SPARQL query without results, imports) answer 204 or an empty 200 body:
            // that is a valid "nothing to return", while a malformed body must still surface as an error.
            if (response.status === 204) {
                return undefined as T;
            }
            const bodyText = await response.text();
            if (bodyText.trim() === '') {
                return undefined as T;
            }
            try {
                return JSON.parse(bodyText) as T;
            } catch (parseError) {
                // The browser's parse message ("Unexpected token 'o'...") means nothing to the user; keep it as the cause.
                // No `data`: describeApiError would show the unreadable body instead of this message.
                throw Object.assign(
                    new Error('The server returned a response that could not be read. Check that the OpenTwins API is working correctly.', { cause: parseError }),
                    { status: response.status }
                );
            }
        } catch (error: any) {
            if (error?.name !== 'AbortError') {
                console.error('[Native fetch error]', error);
            }
            throw error;
        }
    }
}
