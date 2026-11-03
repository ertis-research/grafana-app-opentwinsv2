// src/services/ThingService.ts
import { WoTThing } from "types/wot.types";
import { BaseApiClient } from "./baseClient";

export interface PaginatedThings {
  items: WoTThing[];
  totalCount: number;
  currentPage: number;
  pageSize: number;
  totalPages: number;
}

/** Lightweight Thing entry returned by `/things/summary` (identifier and title only). */
export interface ThingSummary {
  id: string;
  title?: string;
}

export interface PaginatedThingSummaries extends Omit<PaginatedThings, 'items'> {
  items: ThingSummary[];
}

export interface StateWrapper {
  meta: {
    isUpdating: boolean,
    lastUpdate: string
  },
  data: Record<string, any>
}

const SERVICE_ID = '/things';

class ThingService extends BaseApiClient {
  getThings(params?: { page?: number; pageSize?: number; search?: string; showConnections?: boolean }, signal?: AbortSignal) {
    return this.get<PaginatedThings>(`${SERVICE_ID}/things`, params, undefined, signal);
  }

  async getThingsSummary(params?: { page?: number; pageSize?: number; search?: string }, signal?: AbortSignal): Promise<PaginatedThingSummaries> {
    const response = await this.get<any>(`${SERVICE_ID}/things/summary`, params, undefined, signal);
    // Tolerate both camelCase and PascalCase serialization of the backend ThingSummary record
    const rawItems: any[] = response?.items ?? response?.Items ?? [];
    return {
      ...response,
      items: rawItems
        .map((item) => ({ id: item.id ?? item.Id ?? item.thingId ?? '', title: item.title ?? item.Title ?? undefined }))
        .filter((item) => item.id),
    };
  }

  getThingById(id: string) {
    return this.get<any>(`${SERVICE_ID}/things/${encodeURIComponent(id)}`);
  }

  getThingByIdJsonLd(id: string) {
    return this.get<any>(`${SERVICE_ID}/things/${encodeURIComponent(id)}/export/jsonld`);
  }
  
  getThingStateById(id: string) {
    return this.get<any>(`${SERVICE_ID}/things/${encodeURIComponent(id)}/state`);
  }

  postThing(thing: WoTThing) {
    return this.post(`${SERVICE_ID}/things`, thing);
  }

  deleteThing(id: string) {
    return this.delete(`${SERVICE_ID}/things/${encodeURIComponent(id)}`);
  }

  /** Adds links to a registered Thing. The service rejects a link whose `href` and `rel` already exist. */
  addThingLinks(id: string, links: Array<{ href: string; rel?: string }>) {
    return this.post(`${SERVICE_ID}/things/${encodeURIComponent(id)}/links`, links);
  }
}

export const thingService = new ThingService();
