// src/services/ThingService.ts
import { SubscribedEvent, WoTLink, WoTThing } from "types/wot.types";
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

export const dummyState: StateWrapper = {
  meta: {
    isUpdating: false,
    lastUpdate: ''
  },
  data: {}
}

const SERVICE_ID = '/things';

/**
 * The service matches the `href` with a catch-all route segment, so it may keep its slashes: each
 * piece is encoded on its own.
 */
const linkPath = (id: string, { rel, href }: { rel: string; href: string }) =>
  `${SERVICE_ID}/things/${encodeURIComponent(id)}/links/${encodeURIComponent(rel)}/${href.split('/').map(encodeURIComponent).join('/')}`;

class ThingService extends BaseApiClient {
  getThings(params?: { page?: number; pageSize?: number; search?: string; showConnections?: boolean }, signal?: AbortSignal) {
    return this.get<PaginatedThings>(`${SERVICE_ID}/things`, params, undefined, signal);
  }

  /** @param showErrorAlert `false` when the caller shows the failure itself. */
  async getThingsSummary(params?: { page?: number; pageSize?: number; search?: string }, signal?: AbortSignal, showErrorAlert?: boolean): Promise<PaginatedThingSummaries> {
    const response = await this.get<any>(`${SERVICE_ID}/things/summary`, params, undefined, signal, showErrorAlert);
    // Tolerate both camelCase and PascalCase serialization of the backend ThingSummary record
    const rawItems: any[] = response?.items ?? response?.Items ?? [];
    return {
      ...response,
      items: rawItems
        .map((item) => ({ id: item.id ?? item.Id ?? item.thingId ?? '', title: item.title ?? item.Title ?? undefined }))
        .filter((item) => item.id),
    };
  }

  /** @param showErrorAlert `false` when the caller shows the failure itself (e.g. on a graph node). */
  getThingById(id: string, { signal, showErrorAlert }: { signal?: AbortSignal; showErrorAlert?: boolean } = {}) {
    return this.get<any>(`${SERVICE_ID}/things/${encodeURIComponent(id)}`, undefined, undefined, signal, showErrorAlert);
  }

  getThingByIdJsonLd(id: string) {
    return this.get<any>(`${SERVICE_ID}/things/${encodeURIComponent(id)}/export/jsonld`);
  }
  
  /** @param showErrorAlert `false` when the caller can do without the state and ignores its failure. */
  getThingStateById(id: string, showErrorAlert?: boolean, signal?: AbortSignal) {
    return this.get<any>(`${SERVICE_ID}/things/${encodeURIComponent(id)}/state`, undefined, undefined, signal, showErrorAlert);
  }

  postThing(thing: WoTThing) {
    return this.post(`${SERVICE_ID}/things`, thing);
  }

  /** Replaces the whole Thing Description (e.g. to change its rules, which have no endpoint of their own). */
  updateThing(thing: WoTThing) {
    return this.put(`${SERVICE_ID}/things/${encodeURIComponent(thing.id)}`, thing);
  }

  deleteThing(id: string) {
    return this.delete(`${SERVICE_ID}/things/${encodeURIComponent(id)}`);
  }

  /** Adds links to a registered Thing. The service rejects a link whose `href` and `rel` already exist. */
  addThingLinks(id: string, links: WoTLink[]) {
    return this.post(`${SERVICE_ID}/things/${encodeURIComponent(id)}/links`, links);
  }

  /** Replaces the link identified by its current `rel` and `href`. Links without `rel` cannot be addressed. */
  updateThingLink(id: string, current: { rel: string; href: string }, link: WoTLink) {
    return this.put(linkPath(id, current), link);
  }

  deleteThingLink(id: string, link: { rel: string; href: string }) {
    return this.delete(linkPath(id, link));
  }

  /** Adds a subscription, or replaces the one already listening to the same `otv2:event`. */
  saveThingSubscription(id: string, subscription: SubscribedEvent) {
    return this.put(`${SERVICE_ID}/things/${encodeURIComponent(id)}/subscriptions`, subscription);
  }

  deleteThingSubscription(id: string, eventName: string) {
    return this.delete(`${SERVICE_ID}/things/${encodeURIComponent(id)}/subscriptions/${encodeURIComponent(eventName)}`);
  }
}


export const thingService = new ThingService();
