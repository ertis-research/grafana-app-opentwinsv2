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

class OntologyService extends BaseApiClient {
  getOntologies(params?: { page?: number; pageSize?: number; search?: string }) {
    return this.get<PaginatedOntologies>('/ontologies', { params });
  }

  getOntologyById(id: string) {
    return this.get<any>(`/ontologies/${encodeURIComponent(id)}`);
  }

  getOntologyByIdJsonLd(id: string) {
    return this.get<any>(`/ontologies/${encodeURIComponent(id)}/export/jsonld`);
  }

  async postOntology(id: string, file: File) {
    const formData = new FormData();
    formData.append('ontologyFile', file);
    return this.requestWithNativeFetch('POST',`/ontologies/${encodeURIComponent(id)}`, formData);
  }

  deleteOntology(id: string) {
    return this.delete(`/ontologies/${encodeURIComponent(id)}`);
  }
}

export const ontologyService = new OntologyService();
