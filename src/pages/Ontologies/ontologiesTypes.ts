import { SceneObjectState } from '@grafana/scenes';
import { Node, Edge } from 'reactflow';

// ---------------------------------------------------------------------------
// JSON-LD Type Definitions
// ---------------------------------------------------------------------------
export interface JsonLdNode {
  '@id': string;
  '@type'?: string | string[];
  [key: string]: unknown;
}

export interface JsonLdGraph {
  '@context'?: unknown;
  '@graph'?: JsonLdNode[];
  '@id'?: string;
  '@type'?: string | string[];
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Scene State Interface
// ---------------------------------------------------------------------------
export interface OntologyGraphSceneState extends SceneObjectState {
  // Pagination and Search State
  ontologyList: any[];
  page: number;
  pageSize: number;
  searchQuery: string;
  hasMore: boolean;
  loadingList: boolean;
  
  // Graph State
  selectedOntologyId: string | null;
  selectedNodeId: string | null;
  allNodes: Node[];
  allEdges: Edge[];
  nodes: Node[];
  edges: Edge[];
  
  // App Status State
  loadingGraph: boolean;
  error: string | null;
  rawJsonLd: JsonLdGraph | null;
  uploadingFile: boolean;
  deletingOntology: boolean;
}
