import { WoTThing } from "types/wot.types";
import { BaseApiClient } from "./baseClient";


export interface PaginatedConnections {
    items: WoTThing[];
    totalCount: number;
    currentPage: number;
    pageSize: number;
    totalPages: number;
}

const SERVICE_ID = '';

class ConnectionService extends BaseApiClient {
    getConnections(params?: {page?: number; pageSize?: number; search?: string}, signal?: AbortSignal) {
        return this.get<PaginatedConnections>(`${SERVICE_ID}/connections`, params, undefined, signal)
    }

    getConnection(id: string){
        return this.get<any>(`${SERVICE_ID}/connections/${encodeURIComponent(id)}`)
    }

    postConnection(td: WoTThing){
        return this.post(`${SERVICE_ID}/connections`, td)
    }

    putConnection(id: string, td: WoTThing){
        return this.put(`${SERVICE_ID}/connections/${encodeURIComponent(id)}`, td)
    }

    deleteConnection(id: string){
        return this.delete(`${SERVICE_ID}/connections/${encodeURIComponent(id)}`)
    }

    /**
     * Pod running the connection. The list asks for one pod per card, so it can abort the request and turn the
     * alert off: a connection without a pod is a normal case there, not an error worth a toast.
     */
    getConnectionPod(id: string, signal?: AbortSignal, showErrorAlert = true){
        return this.get<any>(`${SERVICE_ID}/connections/${encodeURIComponent(id)}/pod`, undefined, undefined, signal, showErrorAlert)
    }

    getConnectionConfigMap(id: string){
        return this.get<any>(`${SERVICE_ID}/connections/${encodeURIComponent(id)}/configMap`)
    }

    getConnectionLogs(id: string){
        return this.get<any[]>(`${SERVICE_ID}/connections/${encodeURIComponent(id)}/logs`)
    }
}

export const connectionService = new ConnectionService();
