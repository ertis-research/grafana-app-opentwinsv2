// src/services/ThingService.ts
import { BaseApiClient } from "./baseClient";
import { JsonLdGraph } from "types/jsonLd.types";

export interface ItemTwin {
  thingId: string;
  countThings: number;
  thingsOfTwin: string[];
}

export interface PaginatedTwins {
  items: ItemTwin[];
  totalCount: number;
  currentPage: number;
  pageSize: number;
  totalPages: number;
}

const SERVICE_ID = '/twins';

class TwinsService extends BaseApiClient {
  getTwins(params?: { page?: number; pageSize?: number; search?: string }, signal?: AbortSignal) {
    return this.get<PaginatedTwins>(`${SERVICE_ID}/twins`, params, undefined, signal);
  }

  getTwinById(id: string) {
    return this.get<any>(`${SERVICE_ID}/twins/${encodeURIComponent(id)}`);
  }

  getTwinByIdJsonLd(id: string) {
    return this.get<any>(`${SERVICE_ID}/twins/${encodeURIComponent(id)}/export/jsonld`);
  }
  
  getTwinStateById(id: string) {
    return this.get<any>(`${SERVICE_ID}/twins/${encodeURIComponent(id)}/state`);
  }

  postTwin(id: string, twin: JsonLdGraph) {
    return this.post(`${SERVICE_ID}/twins/${encodeURIComponent(id)}`, twin);
  }

  deleteTwin(id: string) {
    return this.delete(`${SERVICE_ID}/twins/${encodeURIComponent(id)}`);
  }
}

export const twinsService = new TwinsService();
