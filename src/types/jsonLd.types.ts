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
