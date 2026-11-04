import React, { useCallback, useContext, useState } from 'react';
import { BaseEdge, Edge, EdgeProps, useReactFlow, useStore } from 'reactflow';
import { GraphActionsContext } from '../../knowledgeGraph/ExplorerActionsContext';
import { Bend, boxOf, center, edgeCurve, toBend } from './edgeGeometry';

export const FLOATING_EDGE = 'floating';
const DRAG_THRESHOLD = 4;
const SNAP_STRAIGHT = 8;

export function toFloatingEdges(edges: Edge[]): Edge[] {
  const lanes = new Map<string, number>();
  return edges.map(e => {
    const key = e.source < e.target ? `${e.source}|${e.target}` : `${e.target}|${e.source}`;
    const lane = lanes.get(key) ?? 0;
    lanes.set(key, lane + 1);
    return { ...e, type: FLOATING_EDGE, data: { ...e.data, lane } };
  });
}

/**
 * Arista recta entre los bordes de los nodos. Se puede arrastrar para curvarla
 * (doble clic la vuelve a su forma automática).
 */
export const FloatingEdge: React.FC<EdgeProps> = ({
  id, source, target, markerEnd, markerStart, style, label, labelStyle, data, selected,
}) => {
  const sourceNode = useStore(useCallback((s) => s.nodeInternals.get(source), [source]));
  const targetNode = useStore(useCallback((s) => s.nodeInternals.get(target), [target]));
  const { onEdgeBend } = useContext(GraphActionsContext);
  const { screenToFlowPosition } = useReactFlow();
  const [dragBend, setDragBend] = useState<Bend | null>(null);
  const [hover, setHover] = useState(false);

  if (!sourceNode?.positionAbsolute || !targetNode?.positionAbsolute || source === target) {
    return null; // los auto-bucles no se dibujan (siguen apareciendo en el panel de detalles)
  }

  const s = boxOf(sourceNode, sourceNode.positionAbsolute);
  const t = boxOf(targetNode, targetNode.positionAbsolute);
  const bend: Bend = dragBend ?? data?.bend ?? { t: 0, n: (data?.autoBend ?? 0) + (data?.laneOffset ?? 0) };
  const { path, h } = edgeCurve(s, t, bend);

  const onPointerDown = (ev: React.PointerEvent) => {
    if (ev.button !== 0) { return; }
    ev.stopPropagation();
    const a = center(s);
    const b = center(t);
    const startX = ev.clientX;
    const startY = ev.clientY;
    let last: Bend | null = null;

    const move = (e: PointerEvent) => {
      if (!last && Math.hypot(e.clientX - startX, e.clientY - startY) < DRAG_THRESHOLD) { return; }
      last = toBend(a, b, screenToFlowPosition({ x: e.clientX, y: e.clientY }));
      setDragBend(last);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (last) {
        // casi recta: se fija recta en lugar de volver a la curvatura automática
        const straight = Math.abs(last.n) < SNAP_STRAIGHT;
        onEdgeBend(id, straight ? { t: 0, n: 0 } : last);
      }
      setDragBend(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const showHandle = hover || selected || dragBend !== null;

  return (
    <g onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        markerStart={markerStart}
        style={style}
        label={label}
        labelX={h.x}
        labelY={h.y}
        labelStyle={labelStyle}
        interactionWidth={0}
      />
      <path
        d={path}
        className="nopan"
        fill="none"
        stroke="transparent"
        strokeWidth={20}
        style={{ cursor: dragBend ? 'grabbing' : 'grab', pointerEvents: 'stroke' }}
        onPointerDown={onPointerDown}
        onDoubleClick={(e) => { e.stopPropagation(); onEdgeBend(id, null); }}
      />
      {showHandle && (
        <circle
          className="nopan"
          cx={h.x}
          cy={h.y}
          r={5}
          fill={style?.stroke ?? '#4fc3f7'}
          style={{ cursor: 'grab' }}
          onPointerDown={onPointerDown}
          onDoubleClick={(e) => { e.stopPropagation(); onEdgeBend(id, null); }}
        />
      )}
    </g>
  );
};
