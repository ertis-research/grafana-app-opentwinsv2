import React, { useCallback, useContext, useRef, useState } from 'react';
import { BaseEdge, EdgeLabelRenderer, EdgeProps, useReactFlow, useStore } from 'reactflow';
import { Icon, IconName, Tooltip, useTheme2 } from '@grafana/ui';
import { EdgeBendContext } from '../EdgeBendContext';
import { Bend, boxOf, center, edgeCurve, toBend } from './edgeGeometry';

const DRAG_THRESHOLD = 4;
const SNAP_STRAIGHT = 8;
/** Vertical distance from the label to the row of badges, so both stay readable. */
const BADGES_OFFSET = 16;

/**
 * Small icon under the label of an edge (`data.badges`), to flag a state without lengthening the
 * label, e.g. a subscription no rule reacts to. The tooltip says what it means.
 */
export interface EdgeBadge {
  icon: IconName;
  tooltip: string;
  /** A problem to notice: the icon and the whole bubble turn red. */
  tone?: 'error';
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
  const onEdgeBend = useContext(EdgeBendContext);
  const { screenToFlowPosition } = useReactFlow();
  const [dragBend, setDragBend] = useState<Bend | null>(null);
  const [hover, setHover] = useState(false);
  const theme = useTheme2();
  // Transparent wide path that receives the pointer: the badge bubble forwards right clicks to it
  const interactionPathRef = useRef<SVGPathElement>(null);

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
  const badges: EdgeBadge[] = data?.badges ?? [];
  const hasError = badges.some((badge) => badge.tone === 'error');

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
        ref={interactionPathRef}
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
      {badges.length > 0 && (
        <EdgeLabelRenderer>
          {/*
            The bubble sits over the middle of the edge, where its bend handle is, so it works as that
            handle (drag to bend, double click to reset) and passes right clicks to the edge for its menu
          */}
          <div
            className="nodrag nopan"
            onPointerDown={onPointerDown}
            onDoubleClick={(e) => { e.stopPropagation(); onEdgeBend(id, null); }}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              interactionPathRef.current?.dispatchEvent(
                new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY })
              );
            }}
            style={{
              cursor: dragBend ? 'grabbing' : 'grab',
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${h.x}px, ${h.y + (label ? BADGES_OFFSET : 0)}px)`,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              // One bubble for the whole row, so the icons read as a single label of the edge
              padding: '2px 6px',
              borderRadius: theme.shape.radius.pill,
              // The red tint is layered over the panel color: on its own it is translucent and the edge would show through
              background: hasError
                ? `linear-gradient(${theme.colors.error.transparent}, ${theme.colors.error.transparent}), ${theme.colors.background.primary}`
                : theme.colors.background.primary,
              border: `1px solid ${hasError ? theme.colors.error.border : theme.colors.border.medium}`,
              boxShadow: theme.shadows.z1,
              pointerEvents: 'all',
            }}
          >
            {badges.map((badge) => (
              <Tooltip key={badge.icon} content={badge.tooltip} placement="bottom">
                <span style={{ display: 'flex', color: badge.tone === 'error' ? theme.colors.error.text : theme.colors.text.secondary }}>
                  <Icon name={badge.icon} size="sm" />
                </span>
              </Tooltip>
            ))}
          </div>
        </EdgeLabelRenderer>
      )}
    </g>
  );
};
