import { Node, XYPosition } from 'reactflow';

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
