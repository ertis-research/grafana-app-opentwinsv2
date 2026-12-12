// src/services/OntologyService.ts
import { ListItem, PaginatedList } from "pages/listsplitview/ListSplitScene";
import { BaseApiClient } from "./baseClient";
import { JsonLdGraph } from "types/jsonLd.types";
import type { SparqlQueryResultRow } from "./twinsService";

export interface ItemOntology extends ListItem{
  countThings: number;
  thingsOfOntology: any[];
}

export interface PaginatedOntologies extends Omit<PaginatedList, 'items'>{
  items: ItemOntology[];
}

const SERVICE_ID = '/twins';

class OntologyService extends BaseApiClient {
  getOntologies(params?: { page?: number; pageSize?: number; search?: string }, signal?: AbortSignal) {
    return this.get<any>(`${SERVICE_ID}/ontologies`, params, undefined, signal)
        .then((rawResponse) => {
          
          // Transform the items
          const mappedItems: ItemOntology[] = rawResponse.items.map((apiItem: any) => {
            const { ontologyId, ...rest } = apiItem; 
            
            return {
              id: ontologyId, // Map to your frontend 'id'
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

  getOntologyById(id: string) {
    return this.get<any>(`${SERVICE_ID}/ontologies/${encodeURIComponent(id)}`);
  }

  getOntologyByIdJsonLd(id: string, signal?: AbortSignal) {
    return this.get<any>(`${SERVICE_ID}/ontologies/${encodeURIComponent(id)}/export/jsonld`, undefined, undefined, signal);
  }

  /** Downloads the ontology serialized in the given RDF format as raw text (the API has no N-Quads export for ontologies). */
  exportOntology(id: string, format: 'ttl' | 'jsonld', signal?: AbortSignal) {
    const endpointByFormat = { ttl: 'TTL', jsonld: 'JsonLd' };
    return this.getText(`${SERVICE_ID}/ontologies/${encodeURIComponent(id)}/export/${endpointByFormat[format]}`, signal);
  }

  /** Creates an ontology from a file. The backend stores the id in lowercase. */
  importOntology(id: string, _format: 'ttl', file: File) {
    const formData = new FormData();
    formData.append('ontologyFile', file);
    return this.requestWithNativeFetch('POST',`${SERVICE_ID}/ontologies/${encodeURIComponent(id)}`, formData);
  }

  /**
   * Creates a Twin by instantiating ontology nodes. Every `@graph` entry must have an ontology
   * `@type` (`<ontologyId>:<name>`) and an `@id` that is not already registered as a Thing.
   */
  instantiateTwin(ontologyId: string, twinId: string, graph: JsonLdGraph) {
    return this.put(`${SERVICE_ID}/ontologies/${encodeURIComponent(ontologyId)}/instanciate/${encodeURIComponent(twinId)}`, graph);
  }

  deleteOntology(id: string) {
    return this.delete(`${SERVICE_ID}/ontologies/${encodeURIComponent(id)}`);
  }

  postQueryOntology(id: string, query: string, signal?: AbortSignal) {
    const formData = new FormData();
    formData.append('stringQuery', query);
    return this.requestWithNativeFetch<SparqlQueryResultRow[] | undefined>(
      'POST',
      `${SERVICE_ID}/ontologies/${encodeURIComponent(id)}/query`,
      formData,
      undefined,
      undefined,
      signal
    )
  }
}

export const ontologyService = new OntologyService();
