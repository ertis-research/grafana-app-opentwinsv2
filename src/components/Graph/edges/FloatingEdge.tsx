import React, { useCallback } from 'react';
import { BaseEdge, Edge, EdgeProps, Position, getBezierPath, useStore } from 'reactflow';

export const FLOATING_EDGE = 'floating';
const LANE_GAP = 16;

export function toFloatingEdges(edges: Edge[]): Edge[] {
  const lanes = new Map<string, number>();
  return edges.map(e => {
    const key = e.source < e.target ? `${e.source}|${e.target}` : `${e.target}|${e.source}`;
    const lane = lanes.get(key) ?? 0;
    lanes.set(key, lane + 1);
    return { ...e, type: FLOATING_EDGE, data: { ...e.data, lane } };
  });
}

// Salida de un rayo desde un punto interior del nodo hasta su borde
function exitPoint(node: any, ox: number, oy: number, dx: number, dy: number) {
  const w = (node.width ?? 180) / 2;
  const h = (node.height ?? 60) / 2;
  const cx = node.positionAbsolute.x + w;
  const cy = node.positionAbsolute.y + h;
  const tx = dx > 0 ? (w - ox) / dx : dx < 0 ? (-w - ox) / dx : Infinity;
  const ty = dy > 0 ? (h - oy) / dy : dy < 0 ? (-h - oy) / dy : Infinity;
  const t = Math.min(tx, ty);
  const position = tx < ty
    ? (dx > 0 ? Position.Right : Position.Left)
    : (dy > 0 ? Position.Bottom : Position.Top);
  return { x: cx + ox + dx * t, y: cy + oy + dy * t, position };
}

export const FloatingEdge: React.FC<EdgeProps> = ({
  id, source, target, markerEnd, style, label, labelStyle, data,
}) => {
  const sourceNode = useStore(useCallback((s) => s.nodeInternals.get(source), [source]));
  const targetNode = useStore(useCallback((s) => s.nodeInternals.get(target), [target]));

  if (!sourceNode?.positionAbsolute || !targetNode?.positionAbsolute || source === target) {
    return null; // los auto-bucles no se dibujan (siguen apareciendo en el panel de detalles)
  }

  const sCx = sourceNode.positionAbsolute.x + (sourceNode.width ?? 180) / 2;
  const sCy = sourceNode.positionAbsolute.y + (sourceNode.height ?? 60) / 2;
  const tCx = targetNode.positionAbsolute.x + (targetNode.width ?? 180) / 2;
  const tCy = targetNode.positionAbsolute.y + (targetNode.height ?? 60) / 2;

  let dx = tCx - sCx;
  let dy = tCy - sCy;
  if (dx === 0 && dy === 0) { dy = 1; }
  const len = Math.hypot(dx, dy);

  // Aristas paralelas (o en sentido contrario) entre el mismo par: se separan en "carriles"
  const maxOff = 0.8 * Math.min(sourceNode.height ?? 60, targetNode.height ?? 60) / 2;
  const off = Math.min((data?.lane ?? 0) * LANE_GAP, maxOff);
  const nx = (-dy / len) * off;
  const ny = (dx / len) * off;

  const s = exitPoint(sourceNode, nx, ny, dx, dy);
  const t = exitPoint(targetNode, nx, ny, -dx, -dy);

  const [path, labelX, labelY] = getBezierPath({
    sourceX: s.x, sourceY: s.y, sourcePosition: s.position,
    targetX: t.x, targetY: t.y, targetPosition: t.position,
  });

  return (
    <BaseEdge
      id={id}
      path={path}
      markerEnd={markerEnd}
      style={style}
      label={label}
      labelX={labelX}
      labelY={labelY}
      labelStyle={labelStyle}
    />
  );
};
