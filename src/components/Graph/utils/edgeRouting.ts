import { Edge, Node } from 'reactflow';
import { Box, Point, boxOf, center, edgeCurve } from '../edges/edgeGeometry';

const LANE_GAP = 36;
const NODE_MARGIN = 12;
const SAMPLES = 16;
// desplazamientos perpendiculares que se prueban, del menos al más curvado
const CANDIDATES = [0, 40, -40, 80, -80, 130, -130, 200, -200, 280, -280];
const MAX_REACH = 300;

/**
 * Aristas tal y como se pintan:
 *  - A -p-> B y B -p-> A se fusionan en una única arista con flecha en ambos extremos.
 *  - Las aristas restantes entre el mismo par de nodos se reparten en carriles para no solaparse.
 */
export function toDisplayEdges(edges: Edge[]): Edge[] {
  const key = (s: string, t: string, label: unknown) => `${s}\u0000${t}\u0000${String(label ?? '')}`;
  const byKey = new Map(edges.map(e => [key(e.source, e.target, e.label), e]));
  const consumed = new Set<string>();
  const merged: Edge[] = [];

  for (const e of edges) {
    if (consumed.has(e.id)) { continue; }
    const reverse = e.source !== e.target ? byKey.get(key(e.target, e.source, e.label)) : undefined;
    if (reverse && !consumed.has(reverse.id)) {
      consumed.add(reverse.id);
      merged.push({ ...e, markerStart: e.markerEnd, data: { ...e.data, bidirectional: true } });
    } else {
      merged.push(e);
    }
  }

  // carriles por par no ordenado, simétricos respecto a la recta entre centros
  const pairKey = (e: Edge) => (e.source < e.target ? `${e.source}|${e.target}` : `${e.target}|${e.source}`);
  const groups = new Map<string, Edge[]>();
  for (const e of merged) {
    const k = pairKey(e);
    if (!groups.has(k)) { groups.set(k, []); }
    groups.get(k)!.push(e);
  }
  const laneOffset = new Map<string, number>();
  for (const group of groups.values()) {
    if (group.length < 2) { continue; }
    group.forEach((e, i) => {
      const off = (i - (group.length - 1) / 2) * LANE_GAP;
      // la perpendicular depende del sentido: se normaliza para que todos usen el mismo lado
      laneOffset.set(e.id, e.source < e.target ? off : -off);
    });
  }

  return merged.map(e => (laneOffset.has(e.id) ? { ...e, data: { ...e.data, laneOffset: laneOffset.get(e.id) } } : e));
}

// Liang–Barsky: ¿el segmento p-q corta el rectángulo?
function segmentHitsBox(p: Point, q: Point, b: Box): boolean {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  let t0 = 0;
  let t1 = 1;
  const checks: Array<[number, number]> = [
    [-dx, p.x - b.x], [dx, b.x + b.w - p.x], [-dy, p.y - b.y], [dy, b.y + b.h - p.y],
  ];
  for (const [pp, qq] of checks) {
    if (pp === 0) {
      if (qq < 0) { return false; }
      continue;
    }
    const r = qq / pp;
    if (pp < 0) {
      if (r > t1) { return false; }
      if (r > t0) { t0 = r; }
    } else {
      if (r < t0) { return false; }
      if (r < t1) { t1 = r; }
    }
  }
  return true;
}

function countHits(s: Box, t: Box, n: number, obstacles: Box[]): number {
  const { p0, c, p2 } = edgeCurve(s, t, { t: 0, n });
  let prev = p0;
  const hit = new Set<Box>();
  for (let i = 1; i <= SAMPLES; i++) {
    const k = i / SAMPLES;
    const a = (1 - k) * (1 - k);
    const b = 2 * (1 - k) * k;
    const d = k * k;
    const cur = { x: a * p0.x + b * c.x + d * p2.x, y: a * p0.y + b * c.y + d * p2.y };
    for (const o of obstacles) {
      if (!hit.has(o) && segmentHitsBox(prev, cur, o)) { hit.add(o); }
    }
    prev = cur;
  }
  return hit.size;
}

/**
 * Calcula para cada arista una curvatura automática (data.autoBend) que evita atravesar otros nodos.
 * Las aristas curvadas a mano (data.bend) no se tocan. Devuelve el mismo objeto si no cambia nada.
 */
export function routeEdges(nodes: Node[], edges: Edge[]): Edge[] {
  const boxes = new Map(nodes.map(n => [n.id, boxOf(n)]));
  const inflated = new Map([...boxes].map(([id, b]) => [id, {
    x: b.x - NODE_MARGIN, y: b.y - NODE_MARGIN, w: b.w + 2 * NODE_MARGIN, h: b.h + 2 * NODE_MARGIN,
  }]));
  let changed = false;

  const routed = edges.map(e => {
    const s = boxes.get(e.source);
    const t = boxes.get(e.target);
    if (!s || !t || e.source === e.target || e.data?.bend) { return e; }

    // solo los nodos cercanos al segmento pueden estorbar
    const a = center(s);
    const b = center(t);
    const minX = Math.min(a.x, b.x) - MAX_REACH;
    const maxX = Math.max(a.x, b.x) + MAX_REACH;
    const minY = Math.min(a.y, b.y) - MAX_REACH;
    const maxY = Math.max(a.y, b.y) + MAX_REACH;
    const obstacles: Box[] = [];
    for (const [id, o] of inflated) {
      if (id === e.source || id === e.target) { continue; }
      if (o.x > maxX || o.x + o.w < minX || o.y > maxY || o.y + o.h < minY) { continue; }
      obstacles.push(o);
    }

    let best = 0;
    if (obstacles.length) {
      let bestHits = Infinity;
      for (const n of CANDIDATES) {
        const hits = countHits(s, t, n, obstacles);
        if (hits < bestHits) { bestHits = hits; best = n; }
        if (hits === 0) { break; }
      }
    }

    if ((e.data?.autoBend ?? 0) === best) { return e; }
    changed = true;
    return { ...e, data: { ...e.data, autoBend: best } };
  });

  return changed ? routed : edges;
}
