import { getBackendSrv } from "@grafana/runtime";
import { lastValueFrom } from "rxjs";

const PLUGIN_ID = 'ertis-ertisopentwinsv20-app';

// Rutas base para el Proxy
export const PROXY_THINGS = `api/plugin-proxy/${PLUGIN_ID}/things`;
export const PROXY_TWINS = `api/plugin-proxy/${PLUGIN_ID}/twins`;
// export const PROXY_DITTO_URL = `api/plugin-proxy/${PLUGIN_ID}/ditto/api/2`;
// export const PROXY_DEVOPS_URL = `api/plugin-proxy/${PLUGIN_ID}/dittodevops/api/2`;

// --- Helper Wrapper ---
export async function fetchFromGrafanaProxy(url: string, options: any) {
    const responseObservable = getBackendSrv().fetch<any>({
        url: url,
        showErrorAlert: false,
        ...options
    });
    //console.log(responseObservable)
    const result = await lastValueFrom(responseObservable);
    //console.log(result)
    return result.data; 
}