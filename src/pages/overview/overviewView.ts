import { Edge, MarkerType, Node } from 'reactflow';
import { EdgeType } from 'components/Graph/core/edges/edgeTypes';
import { EDGE_STYLE, OVERVIEW_NODE, OverviewCanvas, OverviewData, OverviewEdgeData, OverviewEdgeKind, OverviewNode, OverviewNodeData } from './overviewGraph';

/**
 * What the Overview draws, built from the entity graph of `buildOverviewGraph`:
 * - every drawn twin (added, or embedded in one that is) is a box holding its members; a twin that is
 *   a member of exactly one drawn twin is a box inside that box, so the hierarchy reads at a glance;
 * - a member is drawn once per twin it belongs to: each twin has its own view of a Thing, so a
 *   shared Thing gets one copy in every box (copies share `entityNodeId`);
 * - a twin that belongs to several drawn twins is a box of its own, outside all of them (putting it
 *   in one would suggest it belongs to that one more than to the others), and each of them holds a
 *   reference card joined to that box by a `reference` edge.
 * Kept free of React and of the API so it can be tested on its own.
 */

/** React Flow node type of the twin boxes. */
export const TWIN_BOX = 'twinBox';
/** React Flow node type of the layer with the buttons and resize borders of a twin box (added by the renderer). */
export const TWIN_BOX_CONTROLS = 'twinBoxControls';
/** Height of the header of a twin box: the layout leaves this room above its contents. */
export const TWIN_BOX_HEADER_HEIGHT = 64;
/** Narrowest a twin box can be, so its header stays readable. */
export const TWIN_BOX_MIN_WIDTH = 260;

export interface OverviewViewNodeData extends OverviewNodeData {
  /** Id of the entity node it shows: all the copies of an entity share it. */
  entityNodeId: string;
  /** A card standing for a twin whose box is drawn somewhere else. */
  isReference?: boolean;
}

export type OverviewViewNode = Node<OverviewViewNodeData>;
export type OverviewViewEdge = Edge<OverviewEdgeData>;

export interface CanvasView {
  /** Parents before their children, as React Flow requires for `parentId`. */
  nodes: OverviewViewNode[];
  edges: OverviewViewEdge[];
  /** View nodes of the entities the user added: they are always visible. */
  rootIds: Set<string>;
  /** View nodes of each entity node (its box, its copies, its reference cards). */
  occurrences: Map<string, string[]>;
  /** Box each reference card stands for: it is shown together with the card. */
  referencedBoxes: Map<string, string>;
}

/** Id of the copy of an entity inside a twin box. */
export const copyId = (twinId: string, entityNodeId: string) => `${twinId}::${entityNodeId}`;

const edgeId = (kind: OverviewEdgeKind, source: string, label: string, target: string) => JSON.stringify([kind, source, label, target]);

export function buildCanvasView(
  entityGraph: { nodes: OverviewNode[]; edges: Array<Edge<OverviewEdgeData>> },
  canvas: OverviewCanvas,
  data: Pick<OverviewData, 'twinMembers' | 'twinGraphs'>
): CanvasView {
  const entities = new Map(entityGraph.nodes.map((n) => [n.id, n]));
  // In the order the entity graph draws them: added twins first, then the embedded ones
  const twins = entityGraph.nodes.filter((n) => n.data.kind === 'twin').map((n) => n.id);
  const isTwin = new Set(twins);
  const membersOf = (twinId: string) => (data.twinMembers[twinId] ?? []).filter((m) => m !== twinId && entities.has(m));

  // A twin box goes inside the drawn twin that contains it when there is only one (and that does not
  // close a cycle); a twin in several drawn twins stays outside, referenced from each of them
  const boxParent = new Map<string, string | undefined>();
  const reaches = (from: string | undefined, target: string): boolean => {
    for (let current = from; current; current = boxParent.get(current)) {
      if (current === target) {
        return true;
      }
    }
    return false;
  };
  for (const twinId of twins) {
    const drawnParents = twins.filter((p) => p !== twinId && membersOf(p).includes(twinId));
    boxParent.set(twinId, drawnParents.length === 1 && !reaches(drawnParents[0], twinId) ? drawnParents[0] : undefined);
  }

  const nodes: OverviewViewNode[] = [];
  const edges: OverviewViewEdge[] = [];
  const edgeIds = new Set<string>();
  const occurrences = new Map<string, string[]>();
  const referencedBoxes = new Map<string, string>();
  const parentOf = new Map<string, string | undefined>();

  const addNode = (id: string, entityNodeId: string, parent: string | undefined, type: string, extra: Partial<OverviewViewNodeData> = {}) => {
    const entity = entities.get(entityNodeId)!;
    nodes.push({
      id,
      type,
      position: { x: 0, y: 0 },
      parentId: parent,
      extent: parent ? 'parent' : undefined,
      data: { ...entity.data, entityNodeId, ...extra },
    });
    parentOf.set(id, parent);
    occurrences.set(entityNodeId, [...(occurrences.get(entityNodeId) ?? []), id]);
  };
  const addEdge = (template: Pick<OverviewViewEdge, 'label' | 'style' | 'markerEnd'> & { kind: OverviewEdgeKind }, source: string, target: string) => {
    const label = String(template.label ?? '');
    const id = edgeId(template.kind, source, label, target);
    if (edgeIds.has(id)) {
      return;
    }
    edgeIds.add(id);
    edges.push({
      id, source, target, label,
      type: EdgeType.FLOATING,
      data: { kind: template.kind },
      markerEnd: template.markerEnd ?? { type: MarkerType.ArrowClosed, width: 20, height: 20 },
      style: template.style,
    });
  };
  // Membership is the box itself; these edges are not drawn, they let the explorer reveal and hide members
  const memberEdge = { kind: 'member' as const, label: 'member' };
  const referenceEdge = { kind: 'reference' as const, label: '', style: EDGE_STYLE.reference };

  /** View node of a member inside a twin box: its nested box, or its copy in that box. */
  const viewIdIn = (twinId: string, member: string) => (isTwin.has(member) && boxParent.get(member) === twinId ? member : copyId(twinId, member));

  const addBox = (twinId: string, parent?: string) => {
    addNode(twinId, twinId, parent, TWIN_BOX);
    for (const member of membersOf(twinId)) {
      if (isTwin.has(member) && boxParent.get(member) === twinId) {
        addBox(member, twinId);
      } else {
        addNode(copyId(twinId, member), member, twinId, OVERVIEW_NODE, isTwin.has(member) ? { isReference: true } : {});
      }
      addEdge(memberEdge, twinId, viewIdIn(twinId, member));
    }
  };
  twins.filter((twinId) => !boxParent.get(twinId)).forEach((twinId) => addBox(twinId));

  // Each reference card points at the box it stands for: the line is drawn, the layout keeps the box
  // near its references, and the explorer hides the box once no reference to it is shown
  for (const node of nodes.filter((n) => n.data.isReference)) {
    referencedBoxes.set(node.id, node.data.entityNodeId);
    addEdge(referenceEdge, node.id, node.data.entityNodeId);
  }

  // Things outside every twin box, and ontologies, are drawn once at the top level
  const inBoxes = new Set(twins.flatMap(membersOf));
  for (const entity of entityGraph.nodes) {
    if (!isTwin.has(entity.id) && !inBoxes.has(entity.id)) {
      addNode(entity.id, entity.id, undefined, OVERVIEW_NODE);
    }
  }

  // Relations of a twin graph join the copies inside that twin's box
  for (const twinId of twins) {
    const members = new Set(membersOf(twinId));
    for (const { source, target, label } of data.twinGraphs[twinId]?.relations ?? []) {
      if (members.has(source) && members.has(target)) {
        addEdge({ kind: 'relation', label }, viewIdIn(twinId, source), viewIdIn(twinId, target));
      }
    }
  }

  // Any other relation joins the copies that share a box; failing that, the first copy of each end
  for (const edge of entityGraph.edges) {
    const kind = edge.data?.kind;
    if (!kind || kind === 'member' || kind === 'relation') {
      continue;
    }
    const sources = occurrences.get(edge.source) ?? [];
    const targets = occurrences.get(edge.target) ?? [];
    const sameBox = sources.flatMap((s) => targets.filter((t) => parentOf.get(t) === parentOf.get(s)).map((t) => [s, t] as const));
    const pairs = sameBox.length ? sameBox : sources.length && targets.length ? [[sources[0], targets[0]] as const] : [];
    for (const [source, target] of pairs) {
      addEdge({ kind, label: edge.label as string, style: edge.style, markerEnd: edge.markerEnd }, source, target);
    }
  }

  const rootEntities = new Set([...canvas.twins, ...canvas.things]);
  const rootIds = new Set(
    nodes
      .filter((n) => (n.type === TWIN_BOX && rootEntities.has(n.id)) || (n.type !== TWIN_BOX && rootEntities.has(n.data.entityNodeId)) || n.data.kind === 'ontology')
      .map((n) => n.id)
  );
  return { nodes, edges, rootIds, occurrences, referencedBoxes };
}

/** Ids of a node's ancestors (the boxes it is in), innermost first. */
export function ancestorsOf(nodeId: string, nodes: ReadonlyArray<Pick<Node, 'id' | 'parentId'>>): string[] {
  const parents = new Map(nodes.map((n) => [n.id, n.parentId]));
  const ancestors: string[] = [];
  for (let parent = parents.get(nodeId); parent; parent = parents.get(parent)) {
    ancestors.push(parent);
  }
  return ancestors;
}

/**
 * Dashed edges from a node to the other visible copies of its entity, drawn while it is hovered or
 * selected so the copies can be told to be the same Thing.
 */
export function sameEntityEdges(focusId: string | null, nodes: OverviewViewNode[], stroke: string): OverviewViewEdge[] {
  const focus = nodes.find((n) => n.id === focusId);
  if (!focus) {
    return [];
  }
  return nodes
    .filter((n) => n.id !== focus.id && n.data.entityNodeId === focus.data.entityNodeId)
    .map((n) => ({
      id: edgeId('sameEntity', focus.id, '', n.id),
      source: focus.id,
      target: n.id,
      type: EdgeType.FLOATING,
      data: { kind: 'sameEntity' as const },
      style: { stroke, strokeWidth: 2, strokeDasharray: '6 4' },
    }));
}

/**
 * Nodes lit up around a node: all the copies of its entity, its direct neighbours and, for a box, all
 * its contents. When the node is `selected` (not just hovered) the boxes holding the copies light up
 * too, so every twin sharing the Thing stands out.
 */
export function computeViewHighlight(
  focusId: string | null,
  nodes: OverviewViewNode[],
  edges: OverviewViewEdge[],
  { selected = false }: { selected?: boolean } = {}
): Set<string> | null {
  const focus = nodes.find((n) => n.id === focusId);
  if (!focus) {
    return null;
  }
  const lit = new Set([focus.id]);

  const children = new Map<string, string[]>();
  for (const node of nodes) {
    if (node.parentId) {
      children.set(node.parentId, [...(children.get(node.parentId) ?? []), node.id]);
    }
  }
  const addContents = (id: string) => {
    for (const child of children.get(id) ?? []) {
      lit.add(child);
      addContents(child);
    }
  };
  if (focus.type === TWIN_BOX) {
    addContents(focus.id);
  }

  for (const copy of nodes.filter((n) => n.data.entityNodeId === focus.data.entityNodeId)) {
    lit.add(copy.id);
    if (selected) {
      ancestorsOf(copy.id, nodes).forEach((id) => lit.add(id));
    }
  }
  for (const edge of edges) {
    if (edge.data?.kind === 'member') {
      continue;
    }
    if (edge.source === focus.id) {
      lit.add(edge.target);
    } else if (edge.target === focus.id) {
      lit.add(edge.source);
    }
  }
  return lit;
}
