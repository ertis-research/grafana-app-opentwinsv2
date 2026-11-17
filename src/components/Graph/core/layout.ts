import { Edge, Node, XYPosition } from 'reactflow';
import ELK from 'elkjs/lib/elk.bundled.js';

const elk = new ELK();

/** Above this size, animating at 60 renders per second is too expensive: nodes jump to their targets. */
const MAX_ANIMATED_NODES = 400;

/**
 * Moves the nodes to their target positions with a short ease-out animation (e.g. after a relayout).
 * Each frame starts from `getNodes()`, so sizes measured by React Flow and changes made meanwhile are kept.
 * Nodes without a target stay where they are.
 */
export function animateNodePositions<N extends Node>(
  getNodes: () => N[],
  setNodes: (nodes: N[]) => void,
  targets: Map<string, XYPosition>,
  duration = 350
): Promise<void> {
  if (getNodes().length > MAX_ANIMATED_NODES) {
    setNodes(getNodes().map((n) => ({ ...n, position: targets.get(n.id) ?? n.position })));
    return Promise.resolve();
  }
  const from = new Map(getNodes().map((n) => [n.id, n.position]));
  const start = performance.now();

  return new Promise((resolve) => {
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const k = 1 - Math.pow(1 - t, 3); // easeOutCubic
      setNodes(
        getNodes().map((n) => {
          const a = from.get(n.id) ?? n.position;
          const b = targets.get(n.id) ?? a;
          return { ...n, position: { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k } };
        })
      );
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        resolve();
      }
    };
    requestAnimationFrame(step);
  });
}

/** Layered top-down layout (ELK) shared by every graph view. Nodes keep their order and data. */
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

export interface CompoundLayoutOptions {
  /** Size of a node that has no visible children (measured, or estimated while React Flow has not measured it). */
  sizeOf: (node: Node) => { width: number; height: number };
  /** Space kept inside every group around its children; `top` leaves room for the group header. */
  padding: { top: number; side: number };
  /** Smallest size of a group, so its header always fits. */
  minGroupSize: { width: number; height: number };
  /**
   * Size a given group should keep at least (e.g. one the user resized). The group still grows when
   * its children need more room, and its own group grows with it.
   */
  groupMinSizeOf?: (node: Node) => { width: number; height: number } | undefined;
  /**
   * Groups whose contents must stay where they are: they are placed as a single node of size
   * `sizeOf(group)`, and no position is returned for their children.
   */
  isFixedGroup?: (node: Node) => boolean;
}

export interface CompoundLayoutResult {
  /** Position of every node, relative to its parent group (what React Flow expects with `parentId`). */
  positions: Map<string, XYPosition>;
  /** Size of every group that has children (fixed groups excluded: they keep the size `sizeOf` gave). */
  groupSizes: Map<string, { width: number; height: number }>;
}

/**
 * Layout of a graph whose nodes are nested in groups through `parentId` (e.g. twins containing
 * their members). Each group is laid out on its own, from the inside out: a layered layout when its
 * nodes are related (disconnected ones are packed towards `elk.aspectRatio` instead of lining up in a
 * single row), or a tight rectangle packing when they are not. Edges between nodes of different
 * groups are lifted to the groups that contain them, so related groups end up close to each other.
 */
export async function applyElkCompoundLayout(nodes: Node[], edges: Edge[], options: CompoundLayoutOptions): Promise<CompoundLayoutResult> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const parentOf = (id: string) => {
    const parent = byId.get(id)?.parentId;
    return parent && byId.has(parent) ? parent : undefined;
  };
  const childrenOf = new Map<string | undefined, Node[]>();
  for (const node of nodes) {
    const parent = parentOf(node.id);
    childrenOf.set(parent, [...(childrenOf.get(parent) ?? []), node]);
  }
  // Ancestors from the top level down to the node itself
  const pathOf = (id: string): string[] => {
    const path = [id];
    for (let parent = parentOf(id); parent; parent = parentOf(parent)) {
      path.unshift(parent);
    }
    return path;
  };

  const layoutOptions = {
    'elk.algorithm': 'layered',
    'elk.direction': 'DOWN',
    'elk.separateConnectedComponents': 'true',
    'elk.aspectRatio': '1.6',
    'elk.spacing.componentComponent': '60',
    'spacing.nodeNode': '50',
    'layered.spacing.nodeNodeBetweenLayers': '80',
  };
  const { top, side } = options.padding;
  const { width: minWidth, height: minHeight } = options.minGroupSize;

  const toElk = (node: Node): any => {
    const children = childrenOf.get(node.id) ?? [];
    if (!children.length || options.isFixedGroup?.(node)) {
      return { id: node.id, ...options.sizeOf(node) };
    }
    const requested = options.groupMinSizeOf?.(node);
    return {
      id: node.id,
      layoutOptions: {
        ...layoutOptions,
        'elk.padding': `[top=${top},left=${side},bottom=${side},right=${side}]`,
        'elk.nodeSize.constraints': 'MINIMUM_SIZE',
        'elk.nodeSize.minimum': `(${Math.max(minWidth, requested?.width ?? 0)}, ${Math.max(minHeight, requested?.height ?? 0)})`,
      },
      children: children.map(toElk),
      edges: [],
    };
  };
  const root: any = { id: '__root__', layoutOptions, children: (childrenOf.get(undefined) ?? []).map(toElk), edges: [] };

  // Each edge joins the two children of their lowest common container that hold its ends
  const containers = new Map<string, any>([['__root__', root]]);
  const indexContainers = (elkNode: any) => {
    for (const child of elkNode.children ?? []) {
      if (child.children) {
        containers.set(child.id, child);
        indexContainers(child);
      }
    }
  };
  indexContainers(root);
  const lifted = new Set<string>();
  for (const edge of edges) {
    if (!byId.has(edge.source) || !byId.has(edge.target)) {
      continue;
    }
    const a = pathOf(edge.source);
    const b = pathOf(edge.target);
    let depth = 0;
    while (depth < a.length && depth < b.length && a[depth] === b[depth]) {
      depth++;
    }
    // One end inside the other (e.g. a group and its member): nothing to lay out between them
    if (depth === a.length || depth === b.length) {
      continue;
    }
    const container = containers.get(depth === 0 ? '__root__' : a[depth - 1]);
    const key = JSON.stringify([a[depth], b[depth]]);
    if (container && !lifted.has(key)) {
      lifted.add(key);
      container.edges.push({ id: key, sources: [a[depth]], targets: [b[depth]] });
    }
  }
  // Without edges, layers bring nothing and the packing of components leaves gaps: pack the nodes tightly instead
  for (const container of containers.values()) {
    if (!container.edges.length) {
      container.layoutOptions = { ...container.layoutOptions, 'elk.algorithm': 'rectpacking', 'elk.spacing.nodeNode': '40' };
    }
  }

  const laid = await elk.layout(root);
  const positions = new Map<string, XYPosition>();
  const groupSizes = new Map<string, { width: number; height: number }>();
  const collect = (elkNode: any) => {
    for (const child of elkNode.children ?? []) {
      positions.set(child.id, { x: child.x ?? 0, y: child.y ?? 0 });
      if (child.children?.length) {
        groupSizes.set(child.id, { width: child.width, height: child.height });
        collect(child);
      }
    }
  };
  collect(laid);
  return { positions, groupSizes };
}
