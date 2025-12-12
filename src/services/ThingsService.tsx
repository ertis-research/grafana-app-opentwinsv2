import { fetchFromGrafanaProxy, PROXY_THINGS } from "./FetchService";

export interface Thing {
    id: string;
    title: string;
    properties?: any;
    [key: string]: any; 
}

export interface ThingsResponse {
    items: Thing[]; 
    totalCount: number;
    currentPage: number;
    pageSize: number;
    totalPages: number;
}

export const createOrUpdateThingService = async (thing: any) => {
    return await fetchFromGrafanaProxy(`${PROXY_THINGS}/things`, {
        method: 'POST',
        data: thing
    });
}

export const getThingsService = async (page = 0, pageSize = 10): Promise<ThingsResponse> => {
    const url = `${PROXY_THINGS}/things`; 

    return await fetchFromGrafanaProxy(url, {
        method: 'GET'
    });
}