import { JsonLdNode } from "./ontologiesTypes";

// ---------------------------------------------------------------------------
// Parsers & Formatters
// ---------------------------------------------------------------------------

/**
 * Extracts a readable label from a URI or ID by finding the last '#' or '/'.
 * Example: 'http://example.org/ontology#Person' -> 'Person'
 */
export function labelFromId(id: string): string {
  const hash = id.lastIndexOf('#');
  if (hash !== -1) { return id.slice(hash + 1); }
  const slash = id.lastIndexOf('/');
  if (slash !== -1) { return id.slice(slash + 1); }
  return id;
}

/**
 * Determines the best human-readable label for a given JSON-LD node.
 * It checks common label properties (e.g., rdfs:label, name, title).
 */
export function getBestLabel(node: JsonLdNode): string {
  const labelKeys = ['label', 'rdfs:label', 'skos:prefLabel', 'name', 'title'];
  for (const key of labelKeys) {
    const exactKey = Object.keys(node).find(k => k === key || k.endsWith(`#${key}`) || k.endsWith(`/${key}`));
    if (exactKey && node[exactKey]) {
      const val = node[exactKey];
      if (typeof val === 'string') { return val; }
      if (Array.isArray(val) && val.length > 0) {
        const first = val[0];
        if (typeof first === 'string') { return first; }
        if (typeof first === 'object' && first !== null && '@value' in first) { 
          return String((first as any)['@value']); 
        }
      }
      if (typeof val === 'object' && val !== null && '@value' in val) { 
        return String((val as any)['@value']); 
      }
    }
  }
  return labelFromId(node['@id']);
}

/**
 * Extracts outgoing edges (relationships) from a JSON-LD node.
 * Looks for properties that link to other URIs/nodes.
 */
export function edgesFromNode(node: JsonLdNode): Array<{ predicate: string; target: string }> {
  const out: Array<{ predicate: string; target: string }> = [];
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith('@')) { continue; }
    const values = Array.isArray(value) ? value : [value];
    for (const v of values) {
      if (v && typeof v === 'object' && '@id' in (v as object)) {
        out.push({ predicate: key, target: (v as { '@id': string })['@id'] });
      } else if (typeof v === 'string' && v.startsWith('http')) {
        out.push({ predicate: key, target: v });
      }
    }
  }
  return out;
}

/**
 * Extracts literal properties (attributes) from a JSON-LD node,
 * ignoring structural keys like @id, @type, and main labels.
 */
export function extractProperties(node: JsonLdNode): Record<string, any> {
  const props: Record<string, any> = {};
  const ignoredKeys = ['label', 'rdfs:label', 'skos:prefLabel', 'name', 'title'];

  for (const [key, value] of Object.entries(node)) {
    const cleanKey = labelFromId(key);
    if (key.startsWith('@') || ignoredKeys.includes(cleanKey)) { continue; }

    const values = Array.isArray(value) ? value : [value];
    const propertyValues = [];

    for (const v of values) {
      const isEdge = (v && typeof v === 'object' && '@id' in (v as object)) || 
                     (typeof v === 'string' && v.startsWith('http'));
      
      if (!isEdge) {
        if (typeof v === 'object' && v !== null && '@value' in v) {
          propertyValues.push((v as any)['@value']);
        } else {
          propertyValues.push(v);
        }
      }
    }

    if (propertyValues.length > 0) {
      props[cleanKey] = propertyValues.length === 1 ? propertyValues[0] : propertyValues.join(', ');
    }
  }
  return props;
}

// ---------------------------------------------------------------------------
// Styling Helpers
// ---------------------------------------------------------------------------

const COLORS = [
  '#4fc3f7', '#81c784', '#ffb74d', '#f06292', '#ce93d8',
  '#80cbc4', '#ceba07', '#a5d6a7', '#ef9a9a', '#90caf9',
];

/**
 * Generates a consistent color based on the node's type.
 * Uses a simple hash function to map a type string to a specific color from the palette.
 */
export function typeColor(types: string[]): string {
  if (!types.length) { return '#b0bec5'; }
  let hash = 0;
  for (const c of types[0]) { hash = (hash * 31 + c.charCodeAt(0)) & 0xffffffff; }
  return COLORS[Math.abs(hash) % COLORS.length];
}