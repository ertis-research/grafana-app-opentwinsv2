import { getBackendSrv } from "@grafana/runtime";
import { lastValueFrom } from "rxjs";

const PLUGIN_ID = 'ertis-ertisopentwinsv20-app';

export const PROXY_THINGS = `api/plugin-proxy/${PLUGIN_ID}/things`;
export const PROXY_TWINS = `api/plugin-proxy/${PLUGIN_ID}/twins`;
// export const PROXY_DITTO_URL = `api/plugin-proxy/${PLUGIN_ID}/ditto/api/2`;
// export const PROXY_DEVOPS_URL = `api/plugin-proxy/${PLUGIN_ID}/dittodevops/api/2`;

export async function fetchFromGrafanaProxy(url: string, options: any) {
    const responseObservable = getBackendSrv().fetch<any>({
        url: url,
        showErrorAlert: false,
        ...options
    });
    const result = await lastValueFrom(responseObservable);
    return result.data; 
}