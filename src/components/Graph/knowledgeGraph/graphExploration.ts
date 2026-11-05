import { Edge, MarkerType, Node } from 'reactflow';
import { config } from '@grafana/runtime';
import { DEFAULT_H, DEFAULT_W } from '../core/edges/edgeGeometry';
import { GraphIndex } from './graphIndex';

/**
 * Operaciones del explorador sobre el grafo visible: expandir, colapsar y ocultar nodos,
 * colocar los hijos nuevos, resaltar la selección y localizar nodos.
 */

const CHILDREN_PAGE_SIZE = 40;
const GAP_X = 50;
const GAP_Y = 90;

type Rect = { x: number; y: number; w: number; h: number };

const rectOf = (n: Node): Rect => ({
  x: n.position.x, y: n.position.y, w: n.width ?? DEFAULT_W, h: n.height ?? DEFAULT_H,
});
const overlaps = (a: Rect, b: Rect, margin = 20) =>
  a.x < b.x + b.w + margin && a.x + a.w + margin > b.x &&
  a.y < b.y + b.h + margin && a.y + a.h + margin > b.y;

// Los nodos nuevos aún no están medidos: estimamos la altura por nº de propiedades (ajusta el 24),
// salvo que el grafo ya traiga una estimación propia en `height`
const estimateHeight = (n: Node) => n.height ?? DEFAULT_H + 24 * Object.keys(n.data.properties ?? {}).length;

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

/** Visible nodes whose "−" would hide something (children that no other visible parent keeps). */
export function collapsibleNodes(visibleIds: string[], index: GraphIndex): Set<string> {
  const visible = visibleIds.map(id => ({ id }));
  return new Set(visibleIds.filter(id => computeRemoval(id, visible, index, 'children').removed.size > 0));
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
