import { Edge, MarkerType, Node } from 'reactflow';
import ELK from 'elkjs/lib/elk.bundled.js';
import { NodeType } from 'components/Graph/nodes/nodeTypes';
import { JsonLdNode } from 'types/jsonLd.types';
import { config } from '@grafana/runtime';
import * as jsonld from 'jsonld';
import { EdgeType } from '../edges/edgeTypes';
import { buildIndex, GraphIndex } from './graphIndex';
import { JsonLdArray } from 'jsonld/jsonld-spec';

const elk = new ELK();
const CHILDREN_PAGE_SIZE = 40;
const GAP_X = 50;
const GAP_Y = 90;
const DEFAULT_W = 180;
const DEFAULT_H = 60;
const AUTO_SHOW_ALL_MAX = 10;

type Rect = { x: number; y: number; w: number; h: number };

const rectOf = (n: Node): Rect => ({
  x: n.position.x, y: n.position.y, w: n.width ?? DEFAULT_W, h: n.height ?? DEFAULT_H,
});
const overlaps = (a: Rect, b: Rect, margin = 20) =>
  a.x < b.x + b.w + margin && a.x + a.w + margin > b.x &&
  a.y < b.y + b.h + margin && a.y + a.h + margin > b.y;

// Los nodos nuevos aún no están medidos: estimamos la altura por nº de propiedades (ajusta el 24)
const estimateHeight = (n: Node) => DEFAULT_H + 24 * Object.keys(n.data.properties ?? {}).length;

export function placeChildrenBelow(
  parent: Node, children: Node[], existing: Node[]
): Map<string, { x: number; y: number }> {
  const perRow = Math.min(children.length, Math.max(3, Math.ceil(Math.sqrt(children.length * 2))));
  const cellW = DEFAULT_W + GAP_X;

  // 1) disposición relativa (cuadrícula) con origen en (0,0)
  const rel: Array<{ id: string; x: number; y: number }> = [];
  let rowY = 0;
  for (let start = 0; start < children.length; start += perRow) {
    const row = children.slice(start, start + perRow);
    row.forEach((c, i) => rel.push({ id: c.id, x: i * cellW, y: rowY }));
    rowY += Math.max(...row.map(estimateHeight)) + GAP_Y / 2;
  }
  const groupW = Math.min(children.length, perRow) * cellW - GAP_X;
  const groupH = rowY - GAP_Y / 2;

  // 2) punto de partida: centrado bajo el padre
  const p = rectOf(parent);
  const baseX = p.x + p.w / 2 - groupW / 2;
  const baseY = p.y + p.h + GAP_Y;

  // 3) buscar el hueco libre más cercano (desplazamientos ordenados por distancia)
  const offsets: Array<[number, number]> = [];
  for (let dy = 0; dy <= 600; dy += 60) {
    for (let dx = -900; dx <= 900; dx += 150) { offsets.push([dx, dy]); }
  }
  offsets.sort((a, b) => Math.abs(a[0]) + Math.abs(a[1]) - (Math.abs(b[0]) + Math.abs(b[1])));

  const others = existing.filter(n => n.id !== parent.id).map(rectOf);
  const fits = (dx: number, dy: number) => {
    const box: Rect = { x: baseX + dx, y: baseY + dy, w: groupW, h: groupH };
    return !others.some(o => overlaps(box, o));
  };
  const [dx, dy] = offsets.find(([x, y]) => fits(x, y)) ?? [0, 0];

  return new Map(rel.map(r => [r.id, { x: baseX + dx + r.x, y: baseY + dy + r.y }]));
}



export function labelFromId(id: string): string {
  const hash = id.lastIndexOf('#');
  if (hash !== -1) { return id.slice(hash + 1); }
  const slash = id.lastIndexOf('/');
  if (slash !== -1) { return id.slice(slash + 1); }
  return id;
}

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

export function computeRemoval(
  nodeId: string, nodes: ReadonlyArray<{ id: string }>, index: GraphIndex, mode: 'children' | 'node'
) {
  const visible = new Set(nodes.map(n => n.id));

  // 1) nodos que pueden llegar a nodeId (ancestros / mismo ciclo): nunca se eliminan
  const canReach = new Set<string>([nodeId]);
  let stack = [nodeId];
  while (stack.length) {
    const id = stack.pop()!;
    for (const e of index.incoming.get(id) ?? []) {
      if (visible.has(e.source) && !canReach.has(e.source)) { canReach.add(e.source); stack.push(e.source); }
    }
  }

  // 2) candidatos: alcanzables desde nodeId hacia abajo
  const below = new Set<string>();
  stack = [];
  for (const e of index.outgoing.get(nodeId) ?? []) {
    if (visible.has(e.target) && !canReach.has(e.target)) { stack.push(e.target); }
  }
  while (stack.length) {
    const id = stack.pop()!;
    if (below.has(id)) { continue; }
    below.add(id);
    for (const e of index.outgoing.get(id) ?? []) {
      if (visible.has(e.target) && !canReach.has(e.target) && !below.has(e.target)) { stack.push(e.target); }
    }
  }

  // 3) se salvan los alcanzables desde el resto del grafo
  const keep = new Set<string>();
  stack = nodes
    .filter(n => !below.has(n.id) && !(mode === 'node' && n.id === nodeId))   // CAMBIA
    .map(n => n.id);
  while (stack.length) {
    const id = stack.pop()!;
    if (keep.has(id)) { continue; }
    keep.add(id);
    if (id === nodeId) { continue; }
    for (const e of index.outgoing.get(id) ?? []) {
      if (below.has(e.target) && !keep.has(e.target)) { stack.push(e.target); }
    }
  }

  const removed = new Set([...below].filter(id => !keep.has(id)));
  if (mode === 'node') { removed.add(nodeId); }                                // NUEVO
  const patches = new Map<string, { hiddenChildren: number; expanded: boolean }>();
  if (removed.size === 0) { return { removed, patches }; }

  // 4) recontar el "+N" de los afectados
  const remaining = new Set([...visible].filter(id => !removed.has(id)));
  const affected = new Set<string>(mode === 'children' ? [nodeId] : []);       // CAMBIA
  for (const id of removed) {
    for (const e of index.incoming.get(id) ?? []) {
      if (remaining.has(e.source)) { affected.add(e.source); }
    }
  }
  for (const id of affected) {
    const hidden = countHidden(id, remaining, index);
    patches.set(id, { hiddenChildren: hidden, expanded: hidden === 0 });
  }
  return { removed, patches };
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
// ---------------------------------------------------------------------------
// Graph Processing & Layout
// ---------------------------------------------------------------------------

export async function applyElkLayout(nodes: Node[], edges: Edge[], dir = 'DOWN'): Promise<Node[]> {
  const graph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.layered.thoroughness': '1',
      'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
      'elk.direction': dir,
      'nodePlacement.strategy': 'SIMPLE',
      'spacing.nodeNode': '80',
      'spacing.edgeNode': '50',
      'layered.spacing.nodeNodeBetweenLayers': '120'
    },
    children: nodes.map((n) => ({ id: n.id, width: n.width ?? 180, height: n.height ?? 60 })),
    edges: edges.map((e) => ({ id: e.id, sources: [e.source], targets: [e.target] })),
  };

  const layoutedGraph = await elk.layout(graph);
  const posById = new Map((layoutedGraph.children ?? []).map((c: any) => [c.id, c]));
  return nodes.map(node => {
    const p = posById.get(node.id);
    return { ...node, position: { x: p?.x ?? 0, y: p?.y ?? 0 } };
  });
}

function protectNullValues(doc: any): any {
  const text = JSON.stringify(doc);
  if (!text.includes('null')) { return doc; }   // camino rápido: nada que clonar ni parsear
  return JSON.parse(text, (_k, v) => (v === null ? 'No data' : v));
}

export async function parseOntologyGraph(jsonldDoc: any, maxInitialRoots = 30) {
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
      id: n['@id'], type: NodeType.ONTOLOGY, position: { x: 0, y: 0 },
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

export function highlightGraphSelection(nodeId: string | null, nodes: Node[], edges: Edge[]) {
  const highlightedEdges = edges.map((e) => {
    const isConnected = e.source === nodeId || e.target === nodeId;
    const currentColor = isConnected ? '#4fc3f7' : config.theme2.colors.text.maxContrast;
    const currentOpacity = nodeId ? (isConnected ? 1 : 0.5) : 1;
    return {
      ...e,
      animated: isConnected,
      style: {
        ...e.style,
        stroke: currentColor,
        strokeWidth: isConnected ? 3 : 1.5,
        opacity: currentOpacity,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: currentColor,
        width: isConnected ? 12 : 25,
        height: isConnected ? 12 : 25,
      },
      labelStyle: {
        ...e.labelStyle,
        opacity: currentOpacity,
        fontWeight: isConnected ? 'bold' : 'normal',
      }
    };
  });

  const neighbors = new Set<string>();
  if (nodeId) {
    for (const e of edges) {
      if (e.source === nodeId) { neighbors.add(e.target); }
      if (e.target === nodeId) { neighbors.add(e.source); }
    }
  }
  const highlightedNodes = nodes.map(n => ({
    ...n,
    data: { ...n.data, dimmed: nodeId ? (n.id !== nodeId && !neighbors.has(n.id)) : false },
  }));

  return { nodes: highlightedNodes, edges: highlightedEdges };
}

const uniqueTargets = (index: GraphIndex, id: string) =>
  [...new Set((index.outgoing.get(id) ?? []).map(e => e.target))].filter(t => t !== id);

export const countHidden = (id: string, visible: Set<string>, index: GraphIndex) =>
  uniqueTargets(index, id).filter(t => !visible.has(t)).length;

// Hijos ocultos agrupados por predicado (destinos únicos por predicado, sin auto-bucles)
export function hiddenByPredicate(id: string, visible: Set<string>, index: GraphIndex) {
  const byPredicate = new Map<string, Set<string>>();
  for (const e of index.outgoing.get(id) ?? []) {
    if (e.target === id || visible.has(e.target)) { continue; }
    const p = String(e.label ?? '');
    if (!byPredicate.has(p)) { byPredicate.set(p, new Set()); }
    byPredicate.get(p)!.add(e.target);
  }
  return [...byPredicate]
    .map(([predicate, targets]) => ({ predicate, count: targets.size }))
    .sort((a, b) => b.count - a.count);
}

export async function getExpandedGraph(
  nodeId: string, nodes: Node[], edges: Edge[], index: GraphIndex, revealId?: string, predicate?: string
) {
  const parent = nodes.find(n => n.id === nodeId);
  if (!parent) { return { nodes, edges, positions: null, hasChanges: false }; }

  const visible = new Set(nodes.map(n => n.id));
  const targets = predicate === undefined
    ? uniqueTargets(index, nodeId)
    : [...new Set((index.outgoing.get(nodeId) ?? [])
      .filter(e => String(e.label ?? '') === predicate)
      .map(e => e.target))].filter(t => t !== nodeId);
  const pending = targets.filter(id => !visible.has(id));
  const batch = pending.slice(0, CHILDREN_PAGE_SIZE);
  if (revealId && pending.includes(revealId) && !batch.includes(revealId)) { batch.push(revealId); }
  if (batch.length === 0) { return { nodes, edges, positions: null, hasChanges: false }; }

  // Los nodos nuevos nacen en la posición del padre (luego se animan a su sitio)
  const newNodes = batch.map(id => ({ ...index.nodesById.get(id)!, position: { ...parent.position } }));
  batch.forEach(id => visible.add(id));

  // --- aristas incrementales ---
  const known = new Set(edges.map(e => e.id));
  const newEdges: Edge[] = [];
  for (const id of batch) {
    for (const e of [...(index.outgoing.get(id) ?? []), ...(index.incoming.get(id) ?? [])]) {
      if (!known.has(e.id) && visible.has(e.source) && visible.has(e.target)) {
        known.add(e.id);
        newEdges.push(e);
      }
    }
  }

  // --- recontar el "+N" solo de los nodos afectados ---
  const affected = new Set<string>([nodeId, ...batch, ...newEdges.map(e => e.source)]);
  const mergedNodes = [...nodes, ...newNodes].map(n => {
    if (!affected.has(n.id)) { return n; }
    const hidden = countHidden(n.id, visible, index);
    return { ...n, data: { ...n.data, hiddenChildren: hidden, expanded: hidden === 0 } };
  });
  const mergedEdges = [...edges, ...newEdges];

  const positions = placeChildrenBelow(parent, newNodes, nodes);
  return { nodes: mergedNodes, edges: mergedEdges, positions, hasChanges: true };
}

export function findTargetNode(query: string, index: GraphIndex): Node | undefined {
  return index.nodesById.get(query) ?? index.nodesByLabel.get(query);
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
