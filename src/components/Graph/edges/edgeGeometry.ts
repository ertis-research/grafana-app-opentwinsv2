import { Edge, Node } from 'reactflow';

export type Point = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };

/**
 * Curvatura de una arista, en el sistema de referencia del segmento centro(origen) -> centro(destino):
 * t = desplazamiento a lo largo (fracción de la longitud, 0 = punto medio), n = desplazamiento perpendicular en px.
 * Al guardarse relativa, la curva sigue a los nodos cuando estos se mueven.
 */
export type Bend = { t: number; n: number };

/** Quita la curvatura manual de una arista: tras un relayout ya no encaja con las nuevas posiciones. */
export const withoutBend = <T extends Edge>(edge: T): T =>
    edge.data?.bend ? { ...edge, data: { ...edge.data, bend: undefined } } : edge;

export const DEFAULT_W = 180;
export const DEFAULT_H = 60;

export const boxOf = (n: Node, pos: Point = n.position): Box => ({
  x: pos.x, y: pos.y, w: n.width ?? DEFAULT_W, h: n.height ?? DEFAULT_H,
});

export const center = (b: Box): Point => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

// Punto del borde del rectángulo en la dirección centro -> p
export function borderToward(b: Box, p: Point): Point {
  const c = center(b);
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  if (dx === 0 && dy === 0) { return c; }
  const tx = dx !== 0 ? b.w / 2 / Math.abs(dx) : Infinity;
  const ty = dy !== 0 ? b.h / 2 / Math.abs(dy) : Infinity;
  const k = Math.min(tx, ty);
  return { x: c.x + dx * k, y: c.y + dy * k };
}

function frame(a: Point, b: Point) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return { ux: dx / len, uy: dy / len, len, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
}

export function bendPoint(a: Point, b: Point, bend: Bend): Point {
  const { ux, uy, len, mx, my } = frame(a, b);
  return { x: mx + ux * bend.t * len - uy * bend.n, y: my + uy * bend.t * len + ux * bend.n };
}

export function toBend(a: Point, b: Point, p: Point): Bend {
  const { ux, uy, len, mx, my } = frame(a, b);
  const rx = p.x - mx;
  const ry = p.y - my;
  return { t: (rx * ux + ry * uy) / len, n: -rx * uy + ry * ux };
}

export const isStraight = (bend: Bend) => Math.abs(bend.n) < 0.5 && Math.abs(bend.t) < 0.001;

/**
 * Geometría de la arista: recta entre bordes, o curva cuadrática que pasa por el punto de curvatura (h).
 */
export function edgeCurve(s: Box, t: Box, bend: Bend) {
  const a = center(s);
  const b = center(t);
  if (isStraight(bend)) {
    const p0 = borderToward(s, b);
    const p2 = borderToward(t, a);
    const h = { x: (p0.x + p2.x) / 2, y: (p0.y + p2.y) / 2 };
    return { p0, c: h, p2, h, path: `M ${p0.x},${p0.y} L ${p2.x},${p2.y}` };
  }
  const h = bendPoint(a, b, bend);
  const p0 = borderToward(s, h);
  const p2 = borderToward(t, h);
  // control tal que la curva pase por h en t = 0.5
  const c = { x: 2 * h.x - (p0.x + p2.x) / 2, y: 2 * h.y - (p0.y + p2.y) / 2 };
  return { p0, c, p2, h, path: `M ${p0.x},${p0.y} Q ${c.x},${c.y} ${p2.x},${p2.y}` };
}
