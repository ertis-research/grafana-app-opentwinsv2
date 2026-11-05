import { SceneComponentProps, SceneObjectBase, SceneObjectState } from '@grafana/scenes';
import { getAppEvents } from '@grafana/runtime';
import { AppEvents } from '@grafana/data';
import { Edge, NodeChange, XYPosition, applyNodeChanges } from 'reactflow';
import React from 'react';
import { twinsService } from 'services/twinsService';
import { thingService } from 'services/thingService';
import { describeApiError } from 'services/baseClient';
import { ItemOntology } from 'services/ontologyService';
import { WoTThing } from 'types/wot.types';
import { routeEdges } from 'components/Graph/core/edges/edgeRouting';
import { Bend, DEFAULT_W, withoutBend } from 'components/Graph/core/edges/edgeGeometry';
import { animateNodePositions, applyElkLayout } from 'components/Graph/core/layout';
import { GraphIndex, buildIndex } from 'components/Graph/knowledgeGraph/graphIndex';
import { computeRemoval, countHidden, getExpandedGraph, placeChildrenBelow } from 'components/Graph/knowledgeGraph/graphExploration';
import {
  EMPTY_CANVAS, EMPTY_DATA, OverviewCanvas, OverviewData, OverviewEdgeData, OverviewNode, buildOverviewGraph, ontologyNodeId,
} from './overviewGraph';
import { OverviewRenderer } from './OverviewRenderer';
import { parseTwinGraph } from './twinGraphParser';

/** Twins up to this size show their members right away; bigger ones start collapsed behind "+N". */
const AUTO_EXPAND_MAX_MEMBERS = 10;
/** Horizontal gap between the entities added to the canvas, which are placed side by side. */
const ROOT_GAP_X = 150;

export interface OverviewSceneState extends SceneObjectState {
  canvas: OverviewCanvas;
  data: OverviewData;
  /** Visible part of the graph: the added entities plus whatever has been expanded from them. */
  nodes: OverviewNode[];
  edges: Array<Edge<OverviewEdgeData>>;
  selectedNodeId: string | null;
  /** Node ids whose data is being fetched. */
  loadingIds: string[];
  /** Fetch error per node id, shown on the node instead of removing it. */
  errors: Record<string, string>;
  /** Increased when the view should be fitted to the nodes again (new entities, a new layout). */
  layoutVersion: number;
}

/** Ontology class ids may come as plain ids or as nodes, depending on the serializer. */
const classIdOf = (value: any): string | undefined =>
  typeof value === 'string' ? value : value?.thingId ?? value?.id ?? value?.['@id'];

/**
 * Read-only map of the platform. The user adds twins, Things and ontologies to an initially empty
 * canvas and the relations among them are drawn automatically; nothing can be modified from here.
 *
 * Like the knowledge graph explorer, it keeps the whole graph of what is on the canvas (with its
 * index) and shows a part of it: the added entities are always visible, and the rest (e.g. the
 * members of a big twin) is revealed with "+N" and hidden again with "−" or "×".
 */
export class OverviewScene extends SceneObjectBase<OverviewSceneState> {
  static Component = ({ model }: SceneComponentProps<OverviewScene>) => <OverviewRenderer model={model} />;

  private abortController = new AbortController();
  /** Graph changes run one after another, so an animation is not overwritten by an older change. */
  private pendingChange: Promise<void> = Promise.resolve();
  private allEdges: Array<Edge<OverviewEdgeData>> = [];
  private index?: GraphIndex;

  public getIndex = () => this.index;

  constructor(initialState: Partial<OverviewSceneState> = {}) {
    super({
      canvas: EMPTY_CANVAS,
      data: EMPTY_DATA,
      nodes: [],
      edges: [],
      selectedNodeId: null,
      loadingIds: [],
      errors: {},
      layoutVersion: 0,
      ...initialState,
    });

    this.addActivationHandler(() => {
      this.abortController = new AbortController();
      return () => this.abortController.abort();
    });
  }

  /** Adds a twin. Its members are shown at once when there are few; otherwise they wait behind "+N". */
  addTwin = async (twinId: string) => {
    if (this.state.canvas.twins.includes(twinId)) {
      return this.selectNode(twinId);
    }
    const { signal } = this.abortController;
    this.setState({ canvas: { ...this.state.canvas, twins: [...this.state.canvas.twins, twinId] } });
    this.startLoading(twinId);
    this.enqueue(() => this.syncVisibleGraph());

    try {
      // The export is only needed for the relations, types and properties of the members: without it
      // the twin is still shown
      const [members, twinExport] = await Promise.all([
        twinsService.getTwinThings(twinId, signal),
        twinsService.getTwinByIdJsonLd(twinId, signal).catch((err) => {
          console.error(`Could not load the graph of twin ${twinId}`, err);
          return undefined;
        }),
      ]);
      if (signal.aborted) {
        return;
      }
      const memberIds = members.map((m) => m.thingId).filter((id) => id !== twinId);
      const memberNames = Object.fromEntries(members.filter((m) => m.name).map((m) => [m.thingId, m.name!]));
      const twinGraph = twinExport ? await parseTwinGraph(twinExport, memberIds).catch(() => undefined) : undefined;
      this.setData({
        ...this.state.data,
        twinMembers: { ...this.state.data.twinMembers, [twinId]: memberIds },
        memberNames: { ...this.state.data.memberNames, ...memberNames },
        twinGraphs: twinGraph ? { ...this.state.data.twinGraphs, [twinId]: twinGraph } : this.state.data.twinGraphs,
      });
      this.stopLoading(twinId);
      this.enqueue(() => this.syncVisibleGraph());
      if (memberIds.length <= AUTO_EXPAND_MAX_MEMBERS) {
        this.enqueue(() => this.expandStep(twinId, 'member'));
      }
    } catch (err) {
      this.stopLoading(twinId);
      this.failLoading(twinId, describeApiError(err, 'Could not load the things of the twin'), `Failed to load twin ${twinId}`);
      this.enqueue(() => this.syncVisibleGraph());
    }
  };

  /**
   * Adds a Thing (or Connection), or shows it if it was a hidden member of a twin. The lists already
   * return the whole TD, which seeds the cache.
   */
  addThing = (thingId: string, thing?: WoTThing) => {
    if (this.state.nodes.some((n) => n.id === thingId)) {
      return this.selectNode(thingId);
    }
    if (thing) {
      this.setData({ ...this.state.data, thingDescriptions: { ...this.state.data.thingDescriptions, [thingId]: thing } });
    }
    this.setState({ canvas: { ...this.state.canvas, things: [...this.state.canvas.things, thingId] } });
    this.enqueue(() => this.syncVisibleGraph());
  };

  addOntology = (ontology: ItemOntology) => {
    if (this.state.canvas.ontologies.includes(ontology.id)) {
      return this.selectNode(ontologyNodeId(ontology.id));
    }
    const classIds = (ontology.thingsOfOntology ?? []).map(classIdOf).filter((id): id is string => !!id);
    this.setData({ ...this.state.data, ontologyClasses: { ...this.state.data.ontologyClasses, [ontology.id]: classIds } });
    this.setState({ canvas: { ...this.state.canvas, ontologies: [...this.state.canvas.ontologies, ontology.id] } });
    this.enqueue(() => this.syncVisibleGraph());
  };

  /** Removes an entity the user added; members of a removed twin go with it unless something else keeps them. */
  removeNode = (nodeId: string) => {
    const { canvas } = this.state;
    const without = (ids: string[]) => ids.filter((id) => id !== nodeId);
    this.setState({
      canvas: {
        twins: without(canvas.twins),
        things: without(canvas.things),
        ontologies: canvas.ontologies.filter((id) => ontologyNodeId(id) !== nodeId),
      },
    });
    this.enqueue(() => this.syncVisibleGraph());
  };

  clearCanvas = () => {
    // The fetched data is kept: re-adding an entity is then instant
    this.setState({ canvas: EMPTY_CANVAS, nodes: [], edges: [], selectedNodeId: null });
    this.enqueue(() => this.syncVisibleGraph());
  };

  expandNode = (nodeId: string, predicate?: string) => this.enqueue(() => this.expandStep(nodeId, predicate));
  collapseNode = (nodeId: string) => this.enqueue(() => this.hideFromView(nodeId, 'children'));
  /** "×" of a node: an added entity leaves the canvas, anything else is just hidden. */
  hideNode = (nodeId: string) => (this.rootIds().has(nodeId) ? this.removeNode(nodeId) : this.enqueue(() => this.hideFromView(nodeId, 'node')));

  selectNode = (nodeId: string | null) => this.setState({ selectedNodeId: nodeId });

  onNodesChange = (changes: NodeChange[]) => {
    this.setState({ nodes: applyNodeChanges(changes, this.state.nodes) });
    if (changes.some((c) => (c.type === 'position' && c.dragging === false) || c.type === 'dimensions')) {
      this.reroute();
    }
  };

  setEdgeBend = (edgeId: string, bend: Bend | null) => {
    this.setState({ edges: this.state.edges.map((e) => (e.id === edgeId ? { ...e, data: { ...e.data!, bend: bend ?? undefined } } : e)) });
    if (!bend) {
      this.reroute();
    }
  };

  /**
   * Lays out the visible nodes from scratch. A force-like layout (stress) suits a map of loosely
   * related entities better than layers, which line up all the members of a twin in a single row.
   */
  relayout = () =>
    this.enqueue(async () => {
      const edges = this.state.edges.map(withoutBend);
      this.setState({ edges });
      const laid = await applyElkLayout(this.state.nodes, edges, 'DOWN', {
        'elk.algorithm': 'stress',
        'elk.stress.desiredEdgeLength': '220',
      });
      await this.animateTo(new Map(laid.map((n) => [n.id, n.position])));
      this.setState({ layoutVersion: this.state.layoutVersion + 1 });
    });

  private enqueue(change: () => Promise<void> | void) {
    this.pendingChange = this.pendingChange.then(change).catch((err) => console.error('Could not update the overview graph', err));
    return this.pendingChange;
  }

  /** Node ids of the entities the user added: they are always visible. */
  private rootIds(): Set<string> {
    const { twins, things, ontologies } = this.state.canvas;
    return new Set([...twins, ...things, ...ontologies.map(ontologyNodeId)]);
  }

  /**
   * Rebuilds the whole graph from the canvas and the fetched data, then updates the visible part:
   * nodes that no longer exist go away, the added entities appear, and the rest keeps its place.
   */
  private syncVisibleGraph() {
    const { canvas, data, loadingIds, errors } = this.state;
    const built = buildOverviewGraph(canvas, data, { loadingIds: new Set(loadingIds), errors });
    this.allEdges = built.edges;
    this.index = buildIndex(built.nodes, built.edges);

    const roots = this.rootIds();
    const previous = new Map(this.state.nodes.map((n) => [n.id, n]));
    const kept: OverviewNode[] = built.nodes.filter((n) => previous.has(n.id)).map((n) => {
      const old = previous.get(n.id)!;
      return { ...n, position: old.position, width: old.width, height: old.height };
    });

    // New entities go under a visible node they relate to, or else beside everything on the canvas
    const placed = [...kept];
    for (const node of built.nodes.filter((n) => roots.has(n.id) && !previous.has(n.id))) {
      const parent = (this.index.incoming.get(node.id) ?? []).map((e) => placed.find((p) => p.id === e.source)).find(Boolean);
      const position = parent ? placeChildrenBelow(parent, [node], placed).get(node.id)! : besideEverything(placed);
      placed.push({ ...node, position });
    }

    const hasNewEntities = placed.length > kept.length;
    const nodes = this.withHiddenCounts(placed);
    const selectedNodeId = nodes.some((n) => n.id === this.state.selectedNodeId) ? this.state.selectedNodeId : null;
    this.setState({
      nodes,
      edges: this.visibleEdges(nodes),
      selectedNodeId,
      layoutVersion: hasNewEntities ? this.state.layoutVersion + 1 : this.state.layoutVersion,
    });
    this.reroute();
    this.fetchMissingDescriptions();
  }

  /**
   * Shows the hidden children of a node (only those related by `predicate`, when given) and fits the
   * view, since the new children are placed below their parent, usually out of sight.
   */
  private async expandStep(nodeId: string, predicate?: string) {
    if (!this.index) {
      return;
    }
    const result = await getExpandedGraph(nodeId, this.state.nodes, this.state.edges, this.index, undefined, predicate);
    if (!result.hasChanges) {
      return;
    }
    const nodes = this.withHiddenCounts(result.nodes as OverviewNode[]);
    this.setState({ nodes, edges: this.visibleEdges(nodes) }); // the new ones start on their parent
    await this.animateTo(result.positions!);
    this.setState({ layoutVersion: this.state.layoutVersion + 1 });
    this.fetchMissingDescriptions();
  }

  private async hideFromView(nodeId: string, mode: 'children' | 'node') {
    if (!this.index) {
      return;
    }
    const roots = this.rootIds();
    const { removed } = computeRemoval(nodeId, this.state.nodes, this.index, mode);
    const hidden = new Set([...removed].filter((id) => !roots.has(id)));
    if (hidden.size === 0) {
      return;
    }
    // The hidden nodes slide into the node they hang from before disappearing
    const anchor = this.state.nodes.find((n) => n.id === nodeId)!;
    const sliding = new Map([...hidden].filter((id) => id !== nodeId).map((id) => [id, anchor.position]));
    if (sliding.size > 0) {
      await this.animateTo(sliding, 250);
    }
    const nodes = this.withHiddenCounts(this.state.nodes.filter((n) => !hidden.has(n.id)));
    const selectedNodeId = this.state.selectedNodeId && hidden.has(this.state.selectedNodeId) ? null : this.state.selectedNodeId;
    this.setState({ nodes, edges: this.visibleEdges(nodes), selectedNodeId });
    this.reroute();
  }

  /** Recounts the "+N" of every visible node. */
  private withHiddenCounts(nodes: OverviewNode[]): OverviewNode[] {
    const visible = new Set(nodes.map((n) => n.id));
    return nodes.map((n) => {
      const hiddenChildren = this.index ? countHidden(n.id, visible, this.index) : 0;
      return n.data.hiddenChildren === hiddenChildren ? n : { ...n, data: { ...n.data, hiddenChildren } };
    });
  }

  /** Edges of the whole graph between visible nodes, keeping the bends of the ones already drawn. */
  private visibleEdges(nodes: OverviewNode[]): Array<Edge<OverviewEdgeData>> {
    const visible = new Set(nodes.map((n) => n.id));
    const drawn = new Map(this.state.edges.map((e) => [e.id, e.data]));
    return this.allEdges
      .filter((e) => visible.has(e.source) && visible.has(e.target))
      .map((e) => (drawn.has(e.id) ? { ...e, data: { ...drawn.get(e.id), ...e.data! } } : e));
  }

  /**
   * Fetches the TDs of the visible Things that are not cached yet, so big twins do not load every
   * member up front. A failure is kept on its node; the others still load.
   *
   * A twin member whose TD does not exist (404) is not an error: twins may hold contextual nodes
   * with no Thing behind them, and the backend does not flag them in any other way.
   */
  private async fetchMissingDescriptions() {
    const { signal } = this.abortController;
    const { data, loadingIds, errors } = this.state;
    const missing = this.state.nodes
      .filter((n) => n.data.kind !== 'ontology' && n.data.kind !== 'context')
      .map((n) => n.id)
      .filter((id) => !data.thingDescriptions[id] && !loadingIds.includes(id) && !errors[id]);
    if (!missing.length) {
      return;
    }
    this.startLoading(...missing);
    this.enqueue(() => this.syncVisibleGraph());

    const results = await Promise.allSettled(missing.map((id) => thingService.getThingById(id, { signal, showErrorAlert: false })));
    if (signal.aborted) {
      return;
    }
    const twinMembers = new Set(Object.values(this.state.data.twinMembers).flat());
    const fetched: Record<string, WoTThing> = {};
    const contextual: Record<string, true> = {};
    const failed: Record<string, string> = {};
    results.forEach((result, i) => {
      const id = missing[i];
      if (result.status === 'fulfilled') {
        fetched[id] = result.value;
      } else if (result.reason?.status === 404 && twinMembers.has(id)) {
        contextual[id] = true;
      } else {
        failed[id] = describeApiError(result.reason, 'Could not load the Thing Description');
      }
    });
    this.setData({
      ...this.state.data,
      thingDescriptions: { ...this.state.data.thingDescriptions, ...fetched },
      contextualIds: { ...this.state.data.contextualIds, ...contextual },
    });
    this.setState({ errors: { ...this.state.errors, ...failed } });
    this.stopLoading(...missing);
    this.enqueue(() => this.syncVisibleGraph());
  }

  private async animateTo(targets: Map<string, XYPosition>, duration?: number) {
    await animateNodePositions(() => this.state.nodes, (nodes) => this.setState({ nodes }), targets, duration);
    this.reroute();
  }

  private setData(data: OverviewData) {
    this.setState({ data });
  }

  private startLoading(...ids: string[]) {
    this.setState({ loadingIds: [...new Set([...this.state.loadingIds, ...ids])] });
  }

  private stopLoading(...ids: string[]) {
    this.setState({ loadingIds: this.state.loadingIds.filter((id) => !ids.includes(id)) });
  }

  private failLoading(nodeId: string, message: string, title: string) {
    this.setState({ errors: { ...this.state.errors, [nodeId]: message } });
    getAppEvents().publish({ type: AppEvents.alertError.name, payload: [title, message] });
  }

  private reroute() {
    const edges = routeEdges(this.state.nodes, this.state.edges);
    if (edges !== this.state.edges) {
      this.setState({ edges });
    }
  }
}

/** Free spot to the right of every node, aligned with the top of the canvas. */
function besideEverything(nodes: OverviewNode[]): XYPosition {
  if (!nodes.length) {
    return { x: 0, y: 0 };
  }
  const right = Math.max(...nodes.map((n) => n.position.x + (n.width ?? DEFAULT_W)));
  const top = Math.min(...nodes.map((n) => n.position.y));
  return { x: right + ROOT_GAP_X, y: top };
}
