import { fetchFromGrafanaProxy, PROXY_THINGS } from "./FetchService";

export const createOrUpdateTwinService = async (twin: any) => {
    return await fetchFromGrafanaProxy(`${PROXY_THINGS}/things`, {
        method: 'POST',
        data: twin 
    });
}