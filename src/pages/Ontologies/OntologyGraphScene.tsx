import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  SceneObjectBase,
  SceneComponentProps,
  SceneObjectState,
  sceneGraph,
} from '@grafana/scenes';
import { useStyles2 } from '@grafana/ui';
import { GrafanaTheme2 } from '@grafana/data';
import { css } from '@emotion/css';

// ---------------------------------------------------------------------------
// JSON-LD type definitions (minimal surface we actually use)
// ---------------------------------------------------------------------------

interface JsonLdNode {
  '@id': string;
  '@type'?: string | string[];
  [key: string]: unknown;
}

interface JsonLdGraph {
  '@context'?: unknown;
  '@graph'?: JsonLdNode[];
  // When the top-level document IS the graph
  '@id'?: string;
  '@type'?: string | string[];
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Lightweight graph model used internally
// ---------------------------------------------------------------------------

export interface GraphNode {
  id: string;
  label: string;
  types: string[];
  /** Depth from the seed node (0 = root of expansion) */
  depth: number;
  /** Whether this node's children have been loaded */
  expanded: boolean;
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  /** True while a fetch for children is in progress */
  loading?: boolean;
}

export interface GraphEdge {
  source: string;
  target: string;
  label: string;
}

// ---------------------------------------------------------------------------
// Scene state
// ---------------------------------------------------------------------------

interface OntologyGraphSceneState extends SceneObjectState {
  pluginApiUrl: string;
  /** All ontology IDs returned by GET /ontologies */
  ontologyIds: string[];
  /** Currently selected ontology ID (mirrors the scene variable) */
  selectedOntologyId: string | null;
  nodes: GraphNode[];
  edges: GraphEdge[];
  loading: boolean;
  error: string | null;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Extract a human-readable label from a JSON-LD @id */
function labelFromId(id: string): string {
  const hash = id.lastIndexOf('#');
  if (hash !== -1) { return id.slice(hash + 1); }
  const slash = id.lastIndexOf('/');
  if (slash !== -1) { return id.slice(slash + 1); }
  return id;
}

/** Collect outgoing predicate → object pairs from a node */
function edgesFromNode(node: JsonLdNode): Array<{ predicate: string; target: string }> {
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

// ---------------------------------------------------------------------------
// Force-directed layout (pure TS, no d3 dependency)
// Runs a small number of ticks so the initial layout looks decent without
// blocking the thread for long.
// ---------------------------------------------------------------------------

const REPULSION = 8000;
const SPRING_LENGTH = 140;
const SPRING_K = 0.04;
const DAMPING = 0.85;
const TICKS = 120;

function runLayout(
  nodes: GraphNode[],
  edges: GraphEdge[],
  width: number,
  height: number
): GraphNode[] {
  const cx = width / 2;
  const cy = height / 2;

  // Initialise positions for new nodes only
  const positioned = nodes.map((n, i) => ({
    ...n,
    x: n.x ?? cx + Math.cos((2 * Math.PI * i) / nodes.length) * 200,
    y: n.y ?? cy + Math.sin((2 * Math.PI * i) / nodes.length) * 200,
    vx: n.vx ?? 0,
    vy: n.vy ?? 0,
  }));

  const byId = new Map(positioned.map((n) => [n.id, n]));

  for (let t = 0; t < TICKS; t++) {
    // Repulsion between all node pairs
    for (let i = 0; i < positioned.length; i++) {
      for (let j = i + 1; j < positioned.length; j++) {
        const a = positioned[i];
        const b = positioned[j];
        const dx = b.x! - a.x!;
        const dy = b.y! - a.y!;
        const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 1);
        const force = REPULSION / (dist * dist);
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        a.vx! -= fx;
        a.vy! -= fy;
        b.vx! += fx;
        b.vy! += fy;
      }
    }

    // Spring attraction along edges
    for (const edge of edges) {
      const s = byId.get(edge.source);
      const tgt = byId.get(edge.target);
      if (!s || !tgt) { continue; }
      const dx = tgt.x! - s.x!;
      const dy = tgt.y! - s.y!;
      const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 1);
      const force = SPRING_K * (dist - SPRING_LENGTH);
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      s.vx! += fx;
      s.vy! += fy;
      tgt.vx! -= fx;
      tgt.vy! -= fy;
    }

    // Integrate
    for (const n of positioned) {
      n.vx! *= DAMPING;
      n.vy! *= DAMPING;
      n.x! += n.vx!;
      n.y! += n.vy!;
    }
  }

  return positioned;
}

// ---------------------------------------------------------------------------
// Scene object
// ---------------------------------------------------------------------------

export class OntologyGraphScene extends SceneObjectBase<OntologyGraphSceneState> {
  static Component = OntologyGraphSceneRenderer;

  constructor(initialState: Pick<OntologyGraphSceneState, 'pluginApiUrl'>) {
    super({
      ...initialState,
      ontologyIds: [],
      selectedOntologyId: null,
      nodes: [],
      edges: [],
      loading: false,
      error: null,
    });

    this.addActivationHandler(() => {
      // React to the variable change
      const sub = sceneGraph.getVariables(this).subscribeToState(() => {
        const idVar = sceneGraph.lookupVariable('ontologyId', this);
        const id = idVar ? String(idVar.getValue()) : '';
        if (id && id !== this.state.selectedOntologyId) {
          this.loadOntology(id);
        }
      });

      // Initial load of ontology list
      this.fetchOntologyIds();

      return () => sub.unsubscribe();
    });
  }

  // -------------------------------------------------------------------------
  // API calls
  // -------------------------------------------------------------------------

  private async fetchOntologyIds() {
    const { pluginApiUrl } = this.state;
    this.setState({ loading: true, error: null });
    try {
      const res = await fetch(`${pluginApiUrl}/ontologies`, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) { throw new Error(`HTTP ${res.status}`); }
      const data: unknown = await res.json();
      // Accept either string[] or { id: string }[]
      const ids: string[] = Array.isArray(data)
        ? (data as unknown[]).map((d) =>
            typeof d === 'string' ? d : (d as { id: string }).id
          )
        : [];

      // Hydrate the variable options
      const idVar = sceneGraph.lookupVariable('ontologyId', this);
      if (idVar && 'changeValueTo' in idVar) {
        // CustomVariable: rebuild query string from ids
        (idVar as { changeValueTo: (v: string) => void; setState: (s: object) => void }).setState({
          query: ids.join(','),
          value: ids[0] ?? '',
        });
      }

      this.setState({ ontologyIds: ids, loading: false });

      if (ids[0]) {
        this.loadOntology(ids[0]);
      }
    } catch (err) {
      this.setState({ loading: false, error: String(err) });
    }
  }

  async loadOntology(ontologyId: string) {
    const { pluginApiUrl } = this.state;
    this.setState({ loading: true, error: null, nodes: [], edges: [], selectedOntologyId: ontologyId });

    try {
      const res = await fetch(`${pluginApiUrl}/ontologies/${encodeURIComponent(ontologyId)}`, {
        headers: { Accept: 'application/ld+json, application/json' },
      });
      if (!res.ok) { throw new Error(`HTTP ${res.status}`); }
      const jsonld: JsonLdGraph = await res.json();

      // Parse top-level nodes — we only show the first INITIAL_LOAD nodes
      // to avoid overwhelming the canvas; the user expands the rest.
      const rawNodes: JsonLdNode[] = jsonld['@graph'] ?? [jsonld as unknown as JsonLdNode];
      const INITIAL_LOAD = 40;
      const slice = rawNodes.slice(0, INITIAL_LOAD);

      const nodes: GraphNode[] = slice.map((n) => ({
        id: n['@id'],
        label: labelFromId(n['@id']),
        types: Array.isArray(n['@type'])
          ? (n['@type'] as string[]).map(labelFromId)
          : n['@type']
          ? [labelFromId(n['@type'] as string)]
          : [],
        depth: 0,
        expanded: false,
      }));

      const nodeSet = new Set(nodes.map((n) => n.id));
      const edges: GraphEdge[] = [];

      for (const n of slice) {
        for (const { predicate, target } of edgesFromNode(n)) {
          if (nodeSet.has(target)) {
            edges.push({ source: n['@id'], target, label: labelFromId(predicate) });
          }
        }
      }

      this.setState({ nodes, edges, loading: false });
    } catch (err) {
      this.setState({ loading: false, error: String(err) });
    }
  }

  /**
   * Expand a single node: fetch its neighbours from the API and add them
   * to the current graph without re-rendering the whole thing.
   */
  async expandNode(nodeId: string) {
    const { pluginApiUrl, nodes, edges, selectedOntologyId } = this.state;
    if (!selectedOntologyId) { return; }

    // Mark as loading
    this.setState({
      nodes: nodes.map((n) => (n.id === nodeId ? { ...n, loading: true } : n)),
    });

    try {
      const res = await fetch(
        `${pluginApiUrl}/ontologies/${encodeURIComponent(selectedOntologyId)}/nodes/${encodeURIComponent(nodeId)}/neighbours`,
        { headers: { Accept: 'application/ld+json, application/json' } }
      );
      if (!res.ok) { throw new Error(`HTTP ${res.status}`); }
      const jsonld: JsonLdGraph = await res.json();

      const rawNodes: JsonLdNode[] = jsonld['@graph'] ?? [jsonld as unknown as JsonLdNode];
      const existingIds = new Set(this.state.nodes.map((n) => n.id));
      const parentNode = this.state.nodes.find((n) => n.id === nodeId);
      const parentDepth = parentNode?.depth ?? 0;

      const newNodes: GraphNode[] = rawNodes
        .filter((n) => !existingIds.has(n['@id']))
        .map((n) => ({
          id: n['@id'],
          label: labelFromId(n['@id']),
          types: Array.isArray(n['@type'])
            ? (n['@type'] as string[]).map(labelFromId)
            : n['@type']
            ? [labelFromId(n['@type'] as string)]
            : [],
          depth: parentDepth + 1,
          expanded: false,
        }));

      const allIds = new Set([...existingIds, ...newNodes.map((n) => n.id)]);
      const newEdges: GraphEdge[] = rawNodes.flatMap((n) =>
        edgesFromNode(n)
          .filter(({ target }) => allIds.has(target))
          .map(({ predicate, target }) => ({
            source: n['@id'],
            target,
            label: labelFromId(predicate),
          }))
      );

      // Deduplicate edges
      const edgeKey = (e: GraphEdge) => `${e.source}→${e.target}→${e.label}`;
      const existingEdgeKeys = new Set(edges.map(edgeKey));
      const uniqueNewEdges = newEdges.filter((e) => !existingEdgeKeys.has(edgeKey(e)));

      this.setState({
        nodes: [
          ...this.state.nodes.map((n) =>
            n.id === nodeId ? { ...n, expanded: true, loading: false } : n
          ),
          ...newNodes,
        ],
        edges: [...edges, ...uniqueNewEdges],
      });
    } catch (err) {
      this.setState({
        nodes: nodes.map((n) =>
          n.id === nodeId ? { ...n, loading: false } : n
        ),
        error: String(err),
      });
    }
  }
}

// ---------------------------------------------------------------------------
// Canvas renderer
// ---------------------------------------------------------------------------

const NODE_RADIUS = 28;
const COLORS = [
  '#4fc3f7', '#81c784', '#ffb74d', '#f06292', '#ce93d8',
  '#80cbc4', '#fff176', '#a5d6a7', '#ef9a9a', '#90caf9',
];

function typeColor(types: string[]): string {
  if (!types.length) { return '#b0bec5'; }
  let hash = 0;
  for (const c of types[0]) { hash = (hash * 31 + c.charCodeAt(0)) & 0xffffffff; }
  return COLORS[Math.abs(hash) % COLORS.length];
}

function OntologyGraphSceneRenderer({ model }: SceneComponentProps<OntologyGraphScene>) {
  const { nodes, edges, loading, error } = model.useState();
  const styles = useStyles2(getStyles);

  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Pan/zoom state
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 });
  const dragging = useRef<{ startX: number; startY: number; tx: number; ty: number } | null>(null);

  // Laid-out nodes stored in a ref so canvas operations don't cause re-renders
  const layoutRef = useRef<GraphNode[]>([]);
  const [, forceUpdate] = useState(0);

  // Run layout whenever graph changes
  useEffect(() => {
    if (!nodes.length) { layoutRef.current = []; forceUpdate((n) => n + 1); return; }
    const w = containerRef.current?.clientWidth ?? 900;
    const h = containerRef.current?.clientHeight ?? 600;
    layoutRef.current = runLayout(nodes, edges, w, h);
    forceUpdate((n) => n + 1);
  }, [nodes, edges]);

  // Mouse / touch pan
  const onMouseDown = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    if ((e.target as Element).closest('.graph-node')) { return; }
    dragging.current = { startX: e.clientX, startY: e.clientY, tx: transform.x, ty: transform.y };
  }, [transform]);

  const onMouseMove = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    if (!dragging.current) { return; }
    setTransform((t) => ({
      ...t,
      x: dragging.current!.tx + e.clientX - dragging.current!.startX,
      y: dragging.current!.ty + e.clientY - dragging.current!.startY,
    }));
  }, []);

  const onMouseUp = useCallback(() => { dragging.current = null; }, []);

  const onWheel = useCallback((e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    setTransform((t) => ({ ...t, scale: Math.min(4, Math.max(0.15, t.scale * factor)) }));
  }, []);

  const handleNodeClick = useCallback(
    (node: GraphNode) => {
      if (!node.expanded) {
        model.expandNode(node.id);
      }
    },
    [model]
  );

  const byId = new Map(layoutRef.current.map((n) => [n.id, n]));

  return (
    <div ref={containerRef} className={styles.container}>
      {loading && (
        <div className={styles.overlay}>
          <span className={styles.spinner} />
          <span>Loading ontology…</span>
        </div>
      )}
      {error && <div className={styles.error}>⚠ {error}</div>}

      {!nodes.length && !loading && !error && (
        <div className={styles.emptyState}>
          <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
            <circle cx="32" cy="12" r="8" stroke="currentColor" strokeWidth="2" />
            <circle cx="12" cy="52" r="8" stroke="currentColor" strokeWidth="2" />
            <circle cx="52" cy="52" r="8" stroke="currentColor" strokeWidth="2" />
            <line x1="32" y1="20" x2="12" y2="44" stroke="currentColor" strokeWidth="2" />
            <line x1="32" y1="20" x2="52" y2="44" stroke="currentColor" strokeWidth="2" />
            <line x1="20" y1="52" x2="44" y2="52" stroke="currentColor" strokeWidth="2" />
          </svg>
          <p>Select an ontology from the dropdown to begin exploring</p>
        </div>
      )}

      <svg
        ref={svgRef}
        className={styles.svg}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
        onWheel={onWheel}
      >
        <defs>
          <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="10" refY="3.5" orient="auto">
            <polygon points="0 0, 10 3.5, 0 7" fill="var(--arrow-color, #555)" />
          </marker>
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        <g transform={`translate(${transform.x},${transform.y}) scale(${transform.scale})`}>
          {/* Edges */}
          <g className={styles.edgeLayer}>
            {edges.map((edge, i) => {
              const s = byId.get(edge.source);
              const t = byId.get(edge.target);
              if (!s?.x || !t?.x || !s?.y || !t?.y) { return null; }
              const mx = (s.x + t.x) / 2;
              const my = (s.y + t.y) / 2;
              return (
                <g key={i}>
                  <line
                    x1={s.x} y1={s.y} x2={t.x} y2={t.y}
                    className={styles.edge}
                    markerEnd="url(#arrowhead)"
                  />
                  <text x={mx} y={my} className={styles.edgeLabel}>
                    {edge.label.length > 20 ? edge.label.slice(0, 18) + '…' : edge.label}
                  </text>
                </g>
              );
            })}
          </g>

          {/* Nodes */}
          <g>
            {layoutRef.current.map((node) => {
              const color = typeColor(node.types);
              return (
                <g
                  key={node.id}
                  className={`graph-node ${styles.nodeGroup}`}
                  transform={`translate(${node.x ?? 0},${node.y ?? 0})`}
                  onClick={() => handleNodeClick(node)}
                  role="button"
                  aria-label={`Node: ${node.label}`}
                >
                  {/* Outer ring for unexpanded nodes with children hint */}
                  {!node.expanded && (
                    <circle
                      r={NODE_RADIUS + 6}
                      fill="none"
                      stroke={color}
                      strokeWidth="1"
                      strokeDasharray="4 3"
                      opacity="0.5"
                    />
                  )}
                  <circle
                    r={NODE_RADIUS}
                    fill={color}
                    fillOpacity={0.18}
                    stroke={color}
                    strokeWidth={node.expanded ? 2 : 2.5}
                    filter={node.expanded ? undefined : 'url(#glow)'}
                    className={styles.nodeCircle}
                  />
                  {node.loading && (
                    <circle
                      r={NODE_RADIUS - 4}
                      fill="none"
                      stroke={color}
                      strokeWidth="2"
                      strokeDasharray="20 40"
                      className={styles.loadingRing}
                    />
                  )}
                  <text className={styles.nodeLabel} textAnchor="middle" dominantBaseline="middle">
                    {node.label.length > 14 ? node.label.slice(0, 12) + '…' : node.label}
                  </text>
                  {node.types[0] && (
                    <text
                      className={styles.nodeType}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      y={14}
                    >
                      {node.types[0].length > 16 ? node.types[0].slice(0, 14) + '…' : node.types[0]}
                    </text>
                  )}
                  {/* Expand indicator */}
                  {!node.expanded && !node.loading && (
                    <text
                      x={NODE_RADIUS - 4}
                      y={-(NODE_RADIUS - 4)}
                      className={styles.expandBadge}
                      style={{ fill: color }}
                    >
                      +
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </g>
      </svg>

      {/* Legend / controls */}
      <div className={styles.controls}>
        <span className={styles.hint}>Scroll to zoom · Drag to pan · Click node to expand</span>
        <div className={styles.zoomButtons}>
          <button
            className={styles.zoomBtn}
            onClick={() => setTransform((t) => ({ ...t, scale: Math.min(4, t.scale * 1.2) }))}
          >+</button>
          <button
            className={styles.zoomBtn}
            onClick={() => setTransform((t) => ({ ...t, scale: Math.max(0.15, t.scale * 0.83) }))}
          >−</button>
          <button
            className={styles.zoomBtn}
            onClick={() => setTransform({ x: 0, y: 0, scale: 1 })}
            title="Reset view"
          >⌂</button>
        </div>
        <span className={styles.nodeCount}>{nodes.length} nodes · {edges.length} edges</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

function getStyles(theme: GrafanaTheme2) {
  const isDark = theme.isDark;
  const surface = isDark ? theme.colors.background.secondary : '#f4f6f9';
  const textPrimary = theme.colors.text.primary;
  const textSecondary = theme.colors.text.secondary;
  const border = theme.colors.border.weak;

  return {
    container: css`
      position: relative;
      width: 100%;
      height: 100%;
      min-height: 540px;
      background: ${surface};
      border-radius: ${theme.shape.borderRadius(2)};
      overflow: hidden;
      font-family: 'IBM Plex Mono', 'Fira Code', monospace;
      border: 1px solid ${border};
    `,

    svg: css`
      width: 100%;
      height: 100%;
      cursor: grab;
      &:active { cursor: grabbing; }
      --arrow-color: ${isDark ? '#555' : '#aaa'};
    `,

    edgeLayer: css``,

    edge: css`
      stroke: ${isDark ? '#3a3f4b' : '#c8cfda'};
      stroke-width: 1.5px;
      fill: none;
    `,

    edgeLabel: css`
      font-size: 9px;
      fill: ${textSecondary};
      pointer-events: none;
      font-family: 'IBM Plex Mono', monospace;
      opacity: 0.75;
    `,

    nodeGroup: css`
      cursor: pointer;
      transition: opacity 0.15s;
      &:hover > circle { stroke-width: 3.5px; }
    `,

    nodeCircle: css`
      transition: fill-opacity 0.2s, stroke-width 0.15s;
    `,

    nodeLabel: css`
      font-size: 10px;
      font-weight: 600;
      fill: ${textPrimary};
      pointer-events: none;
      font-family: 'IBM Plex Mono', monospace;
      y: -6px;
    `,

    nodeType: css`
      font-size: 8px;
      fill: ${textSecondary};
      pointer-events: none;
      font-family: 'IBM Plex Mono', monospace;
      opacity: 0.8;
    `,

    expandBadge: css`
      font-size: 13px;
      font-weight: 700;
      pointer-events: none;
    `,

    loadingRing: css`
      animation: spin 1s linear infinite;
      @keyframes spin {
        from { transform: rotate(0deg); }
        to   { transform: rotate(360deg); }
      }
    `,

    overlay: css`
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      background: ${isDark ? 'rgba(0,0,0,0.55)' : 'rgba(255,255,255,0.7)'};
      z-index: 10;
      font-size: 14px;
      color: ${textPrimary};
      backdrop-filter: blur(4px);
    `,

    spinner: css`
      width: 22px;
      height: 22px;
      border: 2px solid ${border};
      border-top-color: ${theme.colors.primary.main};
      border-radius: 50%;
      animation: spin 0.75s linear infinite;
      @keyframes spin {
        to { transform: rotate(360deg); }
      }
    `,

    error: css`
      position: absolute;
      top: 12px;
      left: 50%;
      transform: translateX(-50%);
      background: ${theme.colors.error.main}22;
      border: 1px solid ${theme.colors.error.border};
      color: ${theme.colors.error.text};
      padding: 8px 16px;
      border-radius: ${theme.shape.borderRadius(1)};
      font-size: 13px;
      z-index: 20;
    `,

    emptyState: css`
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 16px;
      color: ${textSecondary};
      font-size: 14px;
      pointer-events: none;
      svg { opacity: 0.35; }
      p { margin: 0; opacity: 0.7; }
    `,

    controls: css`
      position: absolute;
      bottom: 12px;
      left: 0;
      right: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 16px;
      pointer-events: none;
    `,

    hint: css`
      font-size: 11px;
      color: ${textSecondary};
      opacity: 0.7;
      font-family: 'IBM Plex Mono', monospace;
    `,

    zoomButtons: css`
      display: flex;
      gap: 4px;
      pointer-events: all;
    `,

    zoomBtn: css`
      width: 28px;
      height: 28px;
      border-radius: ${theme.shape.borderRadius(1)};
      border: 1px solid ${border};
      background: ${isDark ? theme.colors.background.primary : '#fff'};
      color: ${textPrimary};
      font-size: 16px;
      line-height: 1;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background 0.15s;
      &:hover {
        background: ${theme.colors.action.hover};
      }
    `,

    nodeCount: css`
      font-size: 11px;
      color: ${textSecondary};
      opacity: 0.6;
      font-family: 'IBM Plex Mono', monospace;
    `,
  };
}
