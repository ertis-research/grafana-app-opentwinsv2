// src/services/BaseApiClient.ts
import { getBackendSrv } from '@grafana/runtime';
import pluginJson from '../plugin.json';
import { lastValueFrom } from 'rxjs';

const PROXY_BASE_URL = `/api/plugin-proxy/${pluginJson.id}/api`;

export class BaseApiClient {
    /**
     * Método central que maneja todas las peticiones HTTP a través del proxy.
     * Utiliza el genérico <T> para saber qué tipo de dato va a devolver.
     */
    private async request<T>(method: string, endpoint: string, data?: any, params?: any, headers?: Record<string, string | undefined>): Promise<T> {
        try {
            // getBackendSrv().request es más versátil que .get() o .post() por separado
            const options: any = {
                url: `${PROXY_BASE_URL}${endpoint}`,
                method,
                data,
                params,
            };
            if (headers) {
                options.headers = headers;
            }
            console.log('Request options:', options); // Debug
            const responseObservable = getBackendSrv().fetch(options);
            const result = await lastValueFrom(responseObservable);
            //console.log(result)
            return result.data as T

        } catch (error) {
            console.error(`[API Error] ${method} ${endpoint}:`, error);
            // Aquí podrías añadir un sistema de notificaciones global de Grafana si lo deseas
            throw error;
        }
    }

    protected async requestWithNativeFetch<T>(method: string, endpoint: string, data?: any, params?: any, headers?: Record<string, string | undefined>): Promise<T> {
        try {
            const response = await fetch(`${PROXY_BASE_URL}${endpoint}`, {
                method: method,
                body: data,
            });

            if (!response.ok) {
                const errorText = await response.text();
                console.error(`[API Error] ${method} ${endpoint}:`, errorText);
                throw new Error(`Error ${response.status}: ${errorText}`);
            }
            const result = await response.json();
            return result;

        } catch (error) {
            console.error('[Upload Error]', error);
            throw error;
        }
    }

    // --- Métodos de conveniencia (Abstracción) ---

    protected get<T>(endpoint: string, params?: Record<string, any>, headers?: Record<string, string | undefined>) {
        return this.request<T>('GET', endpoint, undefined, params, headers);
    }

    protected post<T>(endpoint: string, data?: any, headers?: Record<string, string | undefined>) {
        return this.request<T>('POST', endpoint, data, undefined, headers);
    }

    protected put<T>(endpoint: string, data?: any, headers?: Record<string, string | undefined>) {
        return this.request<T>('PUT', endpoint, data, undefined, headers);
    }

    protected delete<T>(endpoint: string, data?: any, headers?: Record<string, string | undefined>) {
        return this.request<T>('DELETE', endpoint, data, undefined, headers);
    }
}
