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

/**
 * Layered top-down layout (ELK) shared by every graph view. Nodes keep their order and data.
 * @param layoutOptions ELK options that override the defaults (e.g. another `elk.algorithm`).
 */
export async function applyElkLayout(nodes: Node[], edges: Edge[], dir = 'DOWN', layoutOptions: Record<string, string> = {}): Promise<Node[]> {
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
      'layered.spacing.nodeNodeBetweenLayers': '120',
      ...layoutOptions,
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
