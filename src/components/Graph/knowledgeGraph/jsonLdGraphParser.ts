import { Edge, MarkerType, Node } from 'reactflow';
import { KNOWLEDGE_GRAPH_NODE } from './KnowledgeGraphNode';
import { JsonLdNode } from 'types/jsonLd.types';
import { config } from '@grafana/runtime';
import * as jsonld from 'jsonld';
import { EdgeType } from '../core/edges/edgeTypes';
import { applyElkLayout } from '../core/layout';
import { buildIndex } from './graphIndex';
import { countHidden } from './graphExploration';
import { JsonLdArray } from 'jsonld/jsonld-spec';
import { labelFromId } from './iri';

const AUTO_SHOW_ALL_MAX = 10;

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

export function edgesFromNode(node: JsonLdNode): Array<{ predicate: string; target: string }> {
  const out: Array<{ predicate: string; target: string }> = [];

  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith('@')) { continue; }

    const values = Array.isArray(value) ? value : [value];

    for (const v of values) {
      if (v && typeof v === 'object' && '@id' in (v as object)) {
        out.push({ predicate: key, target: (v as { '@id': string })['@id'] });
      }
      else if (v && typeof v === 'object' && '@list' in (v as object)) {
        const listItems = (v as any)['@list'];
        for (const item of listItems) {
          if (item && typeof item === 'object' && '@id' in item) {
            out.push({ predicate: key, target: item['@id'] });
          }
        }
      }
    }
  }
  return out;
}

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

export function typeColor(types: string[]): string {
  if (!types.length) { return 'hsl(200, 15%, 70%)'; }

  let hash = 0;
  const typeStr = types[0];

  for (let i = 0; i < typeStr.length; i++) {
    hash = (hash * 31 + typeStr.charCodeAt(i)) & 0xffffffff;
  }

  const hue = Math.abs(hash) % 360;
  return `hsl(${hue}, 75%, 65%)`;
}
function protectNullValues(doc: any): any {
  const text = JSON.stringify(doc);
  if (!text.includes('null')) { return doc; }   // camino rápido: nada que clonar ni parsear
  return JSON.parse(text, (_k, v) => (v === null ? 'No data' : v));
}

export async function parseJsonLdGraph(jsonldDoc: any, maxInitialRoots = 30) {
  const safeJsonldDoc = protectNullValues(jsonldDoc);
  console.log('Parsing ontology graph from JSON-LD document:', safeJsonldDoc);
  let flattenedDoc: JsonLdArray = [];
  try {
    flattenedDoc = await jsonld.expand(safeJsonldDoc, { keepFreeFloatingNodes: true });
  } catch (error) {
    console.error('ERROR:', error);
  }
  console.log('Flattened JSON-LD document:', flattenedDoc);
  const rawNodes: JsonLdNode[] = (flattenedDoc as unknown) as JsonLdNode[];
  const allNodeIds = new Set(rawNodes.map((n) => n['@id']));
  const allEdges: Edge[] = [];
  const edgeIds = new Set<string>();
  const childTargets = new Map<string, Set<string>>();            // NUEVO (sustituye a hasChildrenMap)
  const hasParent = new Set<string>();

  const edgeStyle = { stroke: config.theme2.colors.text.maxContrast };
  const edgeMarker = { type: MarkerType.ArrowClosed, color: '#000000', width: 25, height: 25 };

  // Build edges
  for (const n of rawNodes) {
    if (!n['@id']) { continue; }
    for (const { predicate, target } of edgesFromNode(n)) {
      if (allNodeIds.has(target)) {
        // React Flow usa el id como key: si se repite, React deja aristas huérfanas en el DOM al quitarlas.
        // Los IRIs llevan guiones (un separador '-' sería ambiguo) y expand no elimina valores repetidos.
        const edgeId = JSON.stringify([n['@id'], predicate, target]);
        if (edgeIds.has(edgeId)) { continue; }
        edgeIds.add(edgeId);

        // carriles y aristas bidireccionales se resuelven al pintar (toDisplayEdges)
        allEdges.push({
          id: edgeId, source: n['@id'], target, label: labelFromId(predicate),
          type: EdgeType.FLOATING,
          data: {},
          markerEnd: edgeMarker,
          style: edgeStyle,
        });
        if (target !== n['@id']) {
          if (!childTargets.has(n['@id'])) { childTargets.set(n['@id'], new Set()); }
          childTargets.get(n['@id'])!.add(target);
          hasParent.add(target);
        }
      }
    }
  }

  // Build nodes
  const allNodes: Node[] = rawNodes.map((n) => {
    const typeIds: string[] = Array.isArray(n['@type'])
      ? (n['@type'] as string[])
      : n['@type'] ? [n['@type'] as string] : [];
    const types = typeIds.map(labelFromId);

    return {
      id: n['@id'], type: KNOWLEDGE_GRAPH_NODE, position: { x: 0, y: 0 },
      data: {
        label: getBestLabel(n), types, typeIds, expanded: false, color: typeColor(types),
        hasChildren: childTargets.has(n['@id']),
        childCount: childTargets.get(n['@id'])?.size ?? 0,
        hiddenChildren: childTargets.get(n['@id'])?.size ?? 0,                     // NUEVO
        properties: extractProperties(n),
        hasParents: hasParent.has(n['@id']),
        rawId: n['@id'], dimmed: false,
      },
    };
  });

  // NUEVO: índice, raíces y recuento
  const index = buildIndex(allNodes, allEdges);
  const rootIds = allNodes.length <= AUTO_SHOW_ALL_MAX
    ? allNodes.map(n => n.id)
    : findRoots(allNodes, index.outgoing, index.incoming, maxInitialRoots);
  const rootSet = new Set(rootIds);

  let initialNodes = allNodes
    .filter(n => rootSet.has(n.id))
    .map(n => ({                                                   // el recuento va ANTES del layout
      ...n,
      data: { ...n.data, hiddenChildren: countHidden(n.id, rootSet, index) },
    }));
  const initialEdges = allEdges.filter(e => rootSet.has(e.source) && rootSet.has(e.target));

  initialNodes = await applyElkLayout(initialNodes, initialEdges);

  return { allNodes, allEdges, initialNodes, initialEdges, index };                    // NUEVO: index
}

function findRoots(
  allNodes: Node[],
  outgoing: Map<string, Edge[]>,
  incoming: Map<string, Edge[]>,
  maxRoots: number
): string[] {
  const reachable = new Set<string>();
  const roots: string[] = [];

  const markReachable = (start: string) => {
    const stack = [start];
    while (stack.length) {
      const id = stack.pop()!;
      if (reachable.has(id)) { continue; }
      reachable.add(id);
      (outgoing.get(id) ?? []).forEach(e => stack.push(e.target));
    }
  };

  // 1) nodos sin aristas entrantes pero con salientes
  for (const n of allNodes) {
    if (!incoming.has(n.id) && outgoing.has(n.id)) { roots.push(n.id); markReachable(n.id); }
  }
  // 2) lo que quede sin alcanzar (ciclos): el de más salidas de cada componente
  const rest = allNodes
    .filter(n => !reachable.has(n.id) && outgoing.has(n.id))
    .sort((a, b) => outgoing.get(b.id)!.length - outgoing.get(a.id)!.length);
  for (const n of rest) {
    if (!reachable.has(n.id)) { roots.push(n.id); markReachable(n.id); }
  }
  // 3) los nodos totalmente aislados NO se muestran de inicio
  // (si no hay ninguna raíz, muestra algunos para no dejar el lienzo vacío)
  if (roots.length === 0) { return allNodes.slice(0, maxRoots).map(n => n.id); }

  // limitar por out-degree para no pintar cientos de raíces
  return roots
    .sort((a, b) => (outgoing.get(b)?.length ?? 0) - (outgoing.get(a)?.length ?? 0))
    .slice(0, maxRoots);
}
