// src/services/BaseApiClient.ts
import { getBackendSrv } from '@grafana/runtime';
import pluginJson from '../plugin.json';
import { fromEvent, lastValueFrom, takeUntil } from 'rxjs';

/** Extracts the most useful message from a BackendSrv / fetch error. */
export function describeApiError(error: any, fallback: string): string {
    if (typeof error?.data === 'string' && error.data.trim()) {
        return error.data;
    }
    // FastAPI services (e.g. inference pipelines) report the reason as a string `detail`
    const fastApiDetail = typeof error?.data?.detail === 'string' ? error.data.detail : undefined;
    return error?.data?.message || fastApiDetail || error?.data?.title || error?.message || fallback;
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
     */
    protected async request<T>(
        method: string,
        endpoint: string,
        data?: any,
        params?: any,
        headers?: Record<string, string | undefined>,
        signal?: AbortSignal,
        showErrorAlert = true
    ): Promise<T> {
        try {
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

        } catch (error: any) {
            if (error?.name !== 'AbortError' && error?.name !== 'CanceledError') {
                console.error(`[API Error] ${method} ${endpoint}:`, error);
            }
            throw error;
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
            throw new Error(`Error ${response.status}: ${errorText}`);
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
                throw new Error(`Error ${response.status}: ${errorText}`);
            }
            const result = await response.json();
            return result;

        } catch (error: any) {
            const is204 = error.status === 204;
            const isJsonParseError = error.message && error.message.includes('Unexpected end of JSON input');
            const isTypeError = error.name === 'SyntaxError';
            
            if (is204 || isJsonParseError || isTypeError) {
                return undefined as unknown as T;
            }
            if (error?.name !== 'AbortError') {
                console.error('[Upload Error]', error);
            }
            throw error;
        }
    }
}
