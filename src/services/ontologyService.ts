// src/services/OntologyService.ts
import { BaseApiClient } from "./baseClient";

export interface OntologyListItem {
  ontologyId: string;
  countThings: number;
  thingsOfOntology: any[];
}

export interface PaginatedOntologies {
  items: OntologyListItem[];
  totalCount: number;
  currentPage: number;
  pageSize: number;
  totalPages: number;
}

const SERVICE_ID = '/twins';

class OntologyService extends BaseApiClient {
  getOntologies(params?: { page?: number; pageSize?: number; search?: string }) {
    return this.get<PaginatedOntologies>(`${SERVICE_ID}/ontologies`, params);
  }

  getOntologyById(id: string) {
    return this.get<any>(`${SERVICE_ID}/ontologies/${encodeURIComponent(id)}`);
  }

  getOntologyByIdJsonLd(id: string) {
    return this.get<any>(`${SERVICE_ID}/ontologies/${encodeURIComponent(id)}/export/jsonld`);
  }

  postOntology(id: string, file: File) {
    const formData = new FormData();
    formData.append('ontologyFile', file);
    return this.requestWithNativeFetch('POST',`${SERVICE_ID}/ontologies/${encodeURIComponent(id)}`, formData);
  }

  deleteOntology(id: string) {
    return this.delete(`${SERVICE_ID}/ontologies/${encodeURIComponent(id)}`);
  }
}

export const ontologyService = new OntologyService();
