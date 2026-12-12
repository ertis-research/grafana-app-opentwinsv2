// src/services/ThingService.ts
import { ListItem, PaginatedList } from "pages/listsplitview/ListSplitScene";
import { BaseApiClient } from "./baseClient";
import { JsonLdGraph } from "types/jsonLd.types";

/** One row of a SPARQL SELECT answer: variable name to bound value (usually a string, but not guaranteed). */
export type SparqlQueryResultRow = Record<string, unknown>;

export interface ItemTwin extends ListItem{
  countThings: number;
  thingsOfTwin: string[];
}

export interface PaginatedTwins extends Omit<PaginatedList, 'items'>{
  items: ItemTwin[];
}

/** Thing that belongs to a twin, as returned by `/twins/{id}/things`. */
export interface TwinMember {
  thingId: string;
  name?: string;
}

const SERVICE_ID = '/twins';

class TwinsService extends BaseApiClient {
  getTwins(params?: { page?: number; pageSize?: number; search?: string }, signal?: AbortSignal) {
    return this.get<any>(`${SERVICE_ID}/twins`, params, undefined, signal)
      .then((rawResponse) => {
        
        // Transform the items
        const mappedItems: ItemTwin[] = rawResponse.items.map((apiItem: any) => {
          const { thingId, ...rest } = apiItem; 
          
          return {
            id: thingId, // Map to your frontend 'id'
            ...rest
          };
        });

        // Return the new object, which resolves the Promise
        return {
          ...rawResponse,
          items: mappedItems
        };
      });  
  }

  getTwinById(id: string) {
    return this.get<any>(`${SERVICE_ID}/twins/${encodeURIComponent(id)}`);
  }

  /**
   * Things of a twin with their real ids. Prefer it over `thingsOfTwin` of the list, which holds the
   * node names (the TD titles) instead of the ids.
   */
  async getTwinThings(id: string, signal?: AbortSignal): Promise<TwinMember[]> {
    const response = await this.get<any[]>(`${SERVICE_ID}/twins/${encodeURIComponent(id)}/things`, undefined, undefined, signal);
    // Tolerate both camelCase and PascalCase serialization of the backend record
    return (response ?? [])
      .map((item) => ({ thingId: item.thingId ?? item.ThingId ?? '', name: item.name ?? item.Name ?? undefined }))
      .filter((member) => member.thingId);
  }

  getTwinByIdJsonLd(id: string, signal?: AbortSignal) {
    return this.get<any>(`${SERVICE_ID}/twins/${encodeURIComponent(id)}/export/jsonld`, undefined, undefined, signal);
  }
  
  /** Downloads the twin serialized in the given RDF format as raw text. */
  exportTwin(id: string, format: 'ttl' | 'jsonld' | 'nquads', signal?: AbortSignal) {
    const endpointByFormat = { ttl: 'TTL', jsonld: 'JsonLd', nquads: 'NQUADs' };
    return this.getText(`${SERVICE_ID}/twins/${encodeURIComponent(id)}/export/${endpointByFormat[format]}`, signal);
  }

  getTwinStateById(id: string) {
    return this.get<any>(`${SERVICE_ID}/twins/${encodeURIComponent(id)}/state`);
  }

  postTwin(id: string, twin: JsonLdGraph) {
    return this.post(`${SERVICE_ID}/twins/${encodeURIComponent(id)}`, twin);
  }

  /**
   * Creates a twin straight from an RDF file. When `shapeId` is given, the backend validates
   * the graph against that Shape Graph and rejects the import if it does not conform.
   */
  importTwin(id: string, format: 'ttl', file: File, shapeId?: string) {
    const endpointByFormat = { ttl: 'ttl' };
    const formData = new FormData();
    formData.append('twinFile', file);
    return this.requestWithNativeFetch('POST', `${SERVICE_ID}/twins/${encodeURIComponent(id)}/import/${endpointByFormat[format]}`, formData, { shapeId });
  }

  deleteTwin(id: string) {
    return this.delete(`${SERVICE_ID}/twins/${encodeURIComponent(id)}`);
  }

  postQueryTwin(id: string, query: string, signal?: AbortSignal) {
    const formData = new FormData();
    formData.append('stringQuery', query);
    return this.requestWithNativeFetch<SparqlQueryResultRow[] | undefined>(
      'POST',
      `${SERVICE_ID}/twins/${encodeURIComponent(id)}/query`,
      formData,
      undefined,
      undefined,
      signal
    )
  }
}

export const twinsService = new TwinsService();
