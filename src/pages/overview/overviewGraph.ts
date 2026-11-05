import type { CSSProperties } from 'react';
import { Edge, MarkerType, Node } from 'reactflow';
import { EdgeType } from 'components/Graph/core/edges/edgeTypes';
import { typeColor } from 'components/Graph/core/typeColor';
import { WoTThing } from 'types/wot.types';

/**
 * Pure model of the Overview graph: from what the user put on the canvas and what has been fetched,
 * derives the nodes, the relations among them and what a selection highlights. Kept free of React and
 * of the API so it can be tested on its own.
 */

/**
 * `context` nodes belong to a twin graph but have no Thing behind them (no TD in the Things service):
 * they only add context to the twin, so they have no links, subscriptions or page of their own.
 */
export type OverviewNodeKind = 'twin' | 'thing' | 'connection' | 'context' | 'ontology';

/** `relation`: an edge of a twin graph between two of its members (e.g. `monitors`, `hasPart`). */
export type OverviewEdgeKind = 'member' | 'relation' | 'link' | 'subscription' | 'invokes' | 'typedBy';

/** What the JSON-LD export of a twin says about its members, contextual nodes included. */
export interface TwinGraph {
  nodes: Record<string, { label?: string; types: string[]; properties: Record<string, any> }>;
  relations: Array<{ source: string; target: string; label: string }>;
}

/** Entities the user added explicitly. Members of a twin are shown because of the twin, not listed here. */
export interface OverviewCanvas {
  twins: string[];
  things: string[];
  ontologies: string[];
}

/** Everything fetched so far, shared by every entity on the canvas. */
export interface OverviewData {
  thingDescriptions: Record<string, WoTThing>;
  /** Thing ids of each twin, from `/twins/{id}/things`. */
  twinMembers: Record<string, string[]>;
  /** Name of each twin member in its twin graph: the only label a contextual node has. */
  memberNames: Record<string, string>;
  /** Members of twins whose TD does not exist (the Things service answers 404): contextual nodes. */
  contextualIds: Record<string, true>;
  /** Class ids of each ontology (`thingsOfOntology` of the list). */
  ontologyClasses: Record<string, string[]>;
  /** Graph of each twin, from its JSON-LD export. */
  twinGraphs: Record<string, TwinGraph>;
}

export interface OverviewNodeData {
  kind: OverviewNodeKind;
  /** Id of the entity in its own service (ontology nodes have a prefixed node id). */
  entityId: string;
  label: string;
  /** Types as the twins list shows them (local names), or the `@type`s of the TD outside any twin. */
  types: string[];
  /** Literal properties of the node in its twin graph, or the property affordances of its TD (with their type). */
  properties: Record<string, any>;
  /** Canvas twins this node belongs to, so shared Things can be told apart without selecting them. */
  memberOf: Array<{ twinId: string; color: string }>;
  /** Related Things that are not on the canvas at all (their TDs are not loaded), listed in the details. */
  hiddenRelated: string[];
  /** Children in the graph that are not visible right now, revealed with "+N". Counted by the scene. */
  hiddenChildren: number;
  /** Whether the user added it: its "×" removes it from the canvas instead of just hiding it. */
  removable: boolean;
  isLoading: boolean;
  error?: string;
  dimmed: boolean;
  highlighted: boolean;
  /** Colour of the highlight halo (the twin's colour when its members are lit), set while painting. */
  highlightColor?: string;
}

export type OverviewNode = Node<OverviewNodeData>;

export interface OverviewEdgeData {
  kind: OverviewEdgeKind;
}

export const OVERVIEW_NODE = 'overviewNode';

export const EMPTY_CANVAS: OverviewCanvas = { twins: [], things: [], ontologies: [] };
export const EMPTY_DATA: OverviewData = {
  thingDescriptions: {}, twinMembers: {}, memberNames: {}, contextualIds: {}, ontologyClasses: {}, twinGraphs: {},
};

/** Ontology ids are short names that could clash with Thing ids, so their nodes get a prefix. */
export const ontologyNodeId = (ontologyId: string) => `ontology::${ontologyId}`;

/** Stable colour of a twin, used for its node and for the membership dots of its Things. */
export const twinColor = (twinId: string) => typeColor([twinId]);

const asArray = <T>(value: T | T[] | undefined): T[] => (value === undefined ? [] : Array.isArray(value) ? value : [value]);

export const typesOfThing = (thing?: WoTThing): string[] => asArray(thing?.['@type']).filter((t): t is string => typeof t === 'string');

/** Connections are Things whose id lives under `urn:connections:` and whose `@type` gets "Connection". */
export function isConnection(thingId: string, thing?: WoTThing): boolean {
  return thingId.startsWith('urn:connections:') || typesOfThing(thing).some((t) => /(^|:)Connection$/.test(t));
}

function thingKindOf(thingId: string, data: OverviewData): OverviewNodeKind {
  if (data.contextualIds[thingId]) {
    return 'context';
  }
  return isConnection(thingId, data.thingDescriptions[thingId]) ? 'connection' : 'thing';
}

/** A relation found in a Thing Description, before knowing whether its other end is on the canvas. */
interface ThingReference {
  kind: Exclude<OverviewEdgeKind, 'member' | 'typedBy'>;
  source: string;
  target: string;
  label: string;
}

/**
 * Relations a TD declares towards other Things: its links, the sources of the events it subscribes to
 * (the source emits, the Thing listens) and the Things its rules invoke actions on.
 */
export function thingReferences(thingId: string, thing?: WoTThing): ThingReference[] {
  if (!thing) {
    return [];
  }
  const references: ThingReference[] = [];

  for (const link of thing.links ?? []) {
    if (link.href && link.href !== thingId) {
      references.push({ kind: 'link', source: thingId, target: link.href, label: link.rel ?? 'link' });
    }
  }
  for (const subscription of thing['otv2:subscribedEvents'] ?? []) {
    for (const source of subscription['otv2:source'] ?? []) {
      if (source !== thingId) {
        references.push({ kind: 'subscription', source, target: thingId, label: subscription['otv2:event'] });
      }
    }
  }
  const rules: Record<string, any> = thing['otv2:rules'] ?? {};
  for (const rule of Object.values(rules)) {
    for (const invocation of asArray<any>(rule?.['otv2:then']?.['otv2:invokeAction'])) {
      const target = invocation?.thing;
      if (typeof target === 'string' && target !== thingId) {
        references.push({ kind: 'invokes', source: thingId, target, label: `invokes ${invocation.action ?? ''}`.trim() });
      }
    }
  }
  return references;
}

/** The node of a Thing in the graph of the first canvas twin that describes it. */
function twinGraphNodeOf(thingId: string, canvas: OverviewCanvas, data: OverviewData) {
  for (const twinId of canvas.twins) {
    const node = data.twinGraphs[twinId]?.nodes[thingId];
    if (node) {
      return node;
    }
  }
  return undefined;
}

/** Outside a twin a Thing has no property values here, so its property affordances are shown with their type. */
function affordanceTypes(thing?: WoTThing): Record<string, string> {
  return Object.fromEntries(Object.entries(thing?.properties ?? {}).map(([name, affordance]) => [name, affordance?.type ?? '-']));
}

/** A Thing is typed by an ontology when one of its `@type`s is a class of it, with or without the ontology prefix. */
function isTypedBy(types: string[], ontologyId: string, classIds: string[]): boolean {
  return types.some((type) => classIds.some((cls) => type === cls || type === `${ontologyId}:${cls}`));
}

const EDGE_STYLE: Record<OverviewEdgeKind, CSSProperties> = {
  member: { strokeDasharray: '6 4' },
  relation: {},
  link: {},
  subscription: { stroke: '#d97732' },
  invokes: { strokeDasharray: '2 4' },
  typedBy: { stroke: '#56a64b', strokeDasharray: '1 4' },
};

/** Ids of the things on the canvas: added ones plus members of the canvas twins. Twins are excluded (they have their own node). */
function visibleThingIds(canvas: OverviewCanvas, data: OverviewData): string[] {
  const twins = new Set(canvas.twins);
  const ids = new Set<string>();
  for (const twinId of canvas.twins) {
    for (const member of data.twinMembers[twinId] ?? []) {
      ids.add(member);
    }
  }
  for (const thingId of canvas.things) {
    ids.add(thingId);
  }
  return [...ids].filter((id) => !twins.has(id));
}

export interface BuildOverviewGraphOptions {
  loadingIds?: ReadonlySet<string>;
  errors?: Readonly<Record<string, string>>;
}

/**
 * Nodes and edges for what is on the canvas. A Thing shared by several twins is a single node, and a
 * twin is the same node as its interface Thing (they share the id). Edges are only drawn when both
 * ends are on the canvas; the rest are counted in `hiddenRelated`.
 * Positions are left at the origin: the scene keeps the existing ones and lays out the new nodes.
 */
export function buildOverviewGraph(
  canvas: OverviewCanvas,
  data: OverviewData,
  { loadingIds = new Set(), errors = {} }: BuildOverviewGraphOptions = {}
): { nodes: OverviewNode[]; edges: Array<Edge<OverviewEdgeData>> } {
  const thingIds = visibleThingIds(canvas, data);
  const thingNodeIds = new Set([...canvas.twins, ...thingIds]);
  const added = new Set([...canvas.twins, ...canvas.things]);

  const memberOf = new Map<string, Array<{ twinId: string; color: string }>>();
  for (const twinId of canvas.twins) {
    for (const member of data.twinMembers[twinId] ?? []) {
      if (member !== twinId) {
        memberOf.set(member, [...(memberOf.get(member) ?? []), { twinId, color: twinColor(twinId) }]);
      }
    }
  }

  const edges: Array<Edge<OverviewEdgeData>> = [];
  const edgeIds = new Set<string>();
  const hiddenRelated = new Map<string, Set<string>>();
  const addEdge = (kind: OverviewEdgeKind, source: string, target: string, label: string) => {
    const id = JSON.stringify([kind, source, label, target]);
    if (edgeIds.has(id)) {
      return;
    }
    edgeIds.add(id);
    edges.push({
      id, source, target, label,
      type: EdgeType.FLOATING,
      data: { kind },
      markerEnd: { type: MarkerType.ArrowClosed, width: 20, height: 20 },
      style: EDGE_STYLE[kind],
    });
  };
  const addHidden = (nodeId: string, entityId: string) => {
    if (!hiddenRelated.has(nodeId)) {
      hiddenRelated.set(nodeId, new Set());
    }
    hiddenRelated.get(nodeId)!.add(entityId);
  };

  for (const twinId of canvas.twins) {
    for (const member of data.twinMembers[twinId] ?? []) {
      if (member !== twinId) {
        addEdge('member', twinId, member, 'member');
      }
    }
  }

  for (const thingId of thingNodeIds) {
    for (const ref of thingReferences(thingId, data.thingDescriptions[thingId])) {
      const other = ref.source === thingId ? ref.target : ref.source;
      if (thingNodeIds.has(other)) {
        addEdge(ref.kind, ref.source, ref.target, ref.label);
      } else {
        addHidden(thingId, other);
      }
    }
  }

  for (const twinId of canvas.twins) {
    for (const { source, target, label } of data.twinGraphs[twinId]?.relations ?? []) {
      if (thingNodeIds.has(source) && thingNodeIds.has(target)) {
        addEdge('relation', source, target, label);
      }
    }
  }

  for (const ontologyId of canvas.ontologies) {
    const classIds = data.ontologyClasses[ontologyId] ?? [];
    for (const thingId of thingNodeIds) {
      if (isTypedBy(typesOfThing(data.thingDescriptions[thingId]), ontologyId, classIds)) {
        addEdge('typedBy', thingId, ontologyNodeId(ontologyId), 'typed by');
      }
    }
  }

  const baseData = { dimmed: false, highlighted: false, hiddenChildren: 0 };
  const thingNode = (id: string, kind: OverviewNodeKind): OverviewNode => {
    const thing = data.thingDescriptions[id];
    const inTwin = twinGraphNodeOf(id, canvas, data);
    return {
      id,
      type: OVERVIEW_NODE,
      position: { x: 0, y: 0 },
      data: {
        ...baseData,
        kind,
        entityId: id,
        label: thing?.title || inTwin?.label || data.memberNames[id] || id,
        types: inTwin?.types.length ? inTwin.types : typesOfThing(thing),
        properties: inTwin && Object.keys(inTwin.properties).length ? inTwin.properties : affordanceTypes(thing),
        memberOf: memberOf.get(id) ?? [],
        hiddenRelated: [...(hiddenRelated.get(id) ?? [])],
        removable: added.has(id),
        isLoading: loadingIds.has(id),
        error: errors[id],
      },
    };
  };

  const nodes: OverviewNode[] = [
    ...canvas.twins.map((id) => thingNode(id, 'twin')),
    ...thingIds.map((id) => thingNode(id, thingKindOf(id, data))),
    ...canvas.ontologies.map((ontologyId) => ({
      id: ontologyNodeId(ontologyId),
      type: OVERVIEW_NODE,
      position: { x: 0, y: 0 },
      data: {
        ...baseData,
        kind: 'ontology' as const,
        entityId: ontologyId,
        label: ontologyId,
        types: [],
        properties: {},
        memberOf: [],
        hiddenRelated: [],
        removable: true,
        isLoading: loadingIds.has(ontologyNodeId(ontologyId)),
        error: errors[ontologyNodeId(ontologyId)],
      },
    })),
  ];

  // A first estimate of the height, replaced by React Flow once it measures the node
  return { nodes: nodes.map((n) => ({ ...n, height: estimateNodeHeight(n.data) })), edges };
}

/**
 * Rough height of a node before React Flow measures it, so the children placed in a grid below
 * their parent do not overlap: header lines plus one row per property.
 */
export function estimateNodeHeight({ types, label, entityId, properties, isLoading, error }: OverviewNodeData): number {
  const header = 16 + 16 + 20 + (types.length ? 16 : 0) + (label !== entityId ? 14 : 0);
  const propertyCount = Object.keys(properties).length;
  const table = propertyCount ? 8 + 27 * propertyCount : 0;
  const status = isLoading || error ? 26 : 0;
  return header + table + status + 4;
}

/** A twin with every member, recursively through the nested twins on the canvas. */
function wholeTwin(twinId: string, membersByTwin: Map<string, string[]>, into: Set<string>) {
  if (into.has(twinId)) {
    return;
  }
  into.add(twinId);
  for (const member of membersByTwin.get(twinId) ?? []) {
    if (membersByTwin.has(member)) {
      wholeTwin(member, membersByTwin, into);
    } else {
      into.add(member);
    }
  }
}

/**
 * Nodes lit up around a node: a twin lights up all its members, and anything else its direct
 * neighbours. With `wholeTwinsOfMembers` (when a node is selected, not just hovered) a Thing also
 * lights up every whole twin it belongs to: each twin has its own view of the Thing, so the point
 * is seeing all the twins that share it.
 */
export function computeOverviewHighlight(
  selectedId: string | null,
  nodes: OverviewNode[],
  edges: Edge[],
  { wholeTwinsOfMembers = true }: { wholeTwinsOfMembers?: boolean } = {}
): Set<string> | null {
  if (!selectedId || !nodes.some((n) => n.id === selectedId)) {
    return null;
  }
  const membersByTwin = new Map<string, string[]>();
  for (const node of nodes) {
    if (node.data.kind === 'twin') {
      membersByTwin.set(node.id, []);
    }
  }
  for (const edge of edges) {
    if (edge.data?.kind === 'member') {
      membersByTwin.get(edge.source)?.push(edge.target);
    }
  }

  const lit = new Set<string>([selectedId]);
  if (membersByTwin.has(selectedId)) {
    wholeTwin(selectedId, membersByTwin, lit);
  }
  if (wholeTwinsOfMembers) {
    for (const [twinId, members] of membersByTwin) {
      if (members.includes(selectedId)) {
        wholeTwin(twinId, membersByTwin, lit);
      }
    }
  }
  for (const edge of edges) {
    if (edge.source === selectedId) {
      lit.add(edge.target);
    } else if (edge.target === selectedId) {
      lit.add(edge.source);
    }
  }
  return lit;
}
