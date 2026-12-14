import { SceneComponentProps, SceneObjectBase, SceneObjectState } from '@grafana/scenes';
import { getAppEvents } from '@grafana/runtime';
import { AppEvents, rangeUtil } from '@grafana/data';
import { Edge, Node, NodeChange, XYPosition, applyNodeChanges } from 'reactflow';
import React from 'react';
import { ItemTwin, twinsService } from 'services/twinsService';
import { thingService } from 'services/thingService';
import { describeApiError } from 'services/baseClient';
import { ItemOntology } from 'services/ontologyService';
import { WoTThing } from 'types/wot.types';
import { routeEdges } from 'components/Graph/core/edges/edgeRouting';
import { Bend, withoutBend } from 'components/Graph/core/edges/edgeGeometry';
import { animateNodePositions, applyElkCompoundLayout } from 'components/Graph/core/layout';
import { GraphIndex, buildIndex } from 'components/Graph/knowledgeGraph/graphIndex';
import { computeRemoval, countHidden, getExpandedGraph } from 'components/Graph/knowledgeGraph/graphExploration';
import {
  EMPTY_CANVAS, EMPTY_DATA, OverviewCanvas, OverviewData, OverviewEdgeData, OverviewNode, buildOverviewGraph, estimateNodeHeight, ontologyNodeId,
} from './overviewGraph';
import { CanvasView, OverviewViewEdge, OverviewViewNode, TWIN_BOX, TWIN_BOX_HEADER_HEIGHT, TWIN_BOX_MIN_WIDTH, ancestorsOf, buildCanvasView } from './overviewView';
import { OverviewRenderer } from './OverviewRenderer';
import { parseTwinGraph } from './twinGraphParser';

/** Added twins up to this size show their members right away; bigger ones start collapsed behind "+N". */
const AUTO_EXPAND_MAX_MEMBERS = 10;
/** Page size used to list every twin id of the platform. */
const TWIN_IDS_PAGE_SIZE = 500;
const NODE_DEFAULT_WIDTH = 200;
/** Room kept inside a twin box around its members; the top one holds the header. */
const BOX_PADDING = { top: TWIN_BOX_HEADER_HEIGHT + 16, side: 20 };
/** A measured size this far from the one used by the layout means nodes may overlap: lay out again. */
const RELAYOUT_SIZE_TOLERANCE = 8;

export interface OverviewSceneState extends SceneObjectState {
  canvas: OverviewCanvas;
  data: OverviewData;
  /** Visible part of the view: the added entities plus whatever has been expanded from them. */
  nodes: OverviewViewNode[];
  edges: OverviewViewEdge[];
  selectedNodeId: string | null;
  /** Entity ids whose data is being fetched. */
  loadingIds: string[];
  /** Fetch error per entity id, shown on its nodes instead of removing them. */
  errors: Record<string, string>;
  /** Increased when the view should be fitted to the nodes again (after a layout, except when the user resizes a box). */
  layoutVersion: number;
  /** Node the view should move to; `version` changes on every request, even for the same node. */
  centerRequest: { nodeId: string; version: number } | null;
  /** How often the state of the visible Things reloads by itself (Grafana interval such as '5s'; empty means off). */
  autoRefreshInterval: string;
  isRefreshingStates: boolean;
}

/**
 * The state of a Thing wraps each property (`{ value, ...metadata }`): the cards only show the value.
 * Properties that come unwrapped are kept as they are.
 */
function propertyValuesOf(stateData: Record<string, any> | undefined): Record<string, any> | undefined {
  if (!stateData) {
    return undefined;
  }
  return Object.fromEntries(
    Object.entries(stateData).map(([name, entry]) => [
      name,
      entry !== null && typeof entry === 'object' && 'value' in entry ? entry.value : entry,
    ])
  );
}

/** Ontology class ids may come as plain ids or as nodes, depending on the serializer. */
const classIdOf = (value: any): string | undefined =>
  typeof value === 'string' ? value : value?.thingId ?? value?.id ?? value?.['@id'];

/**
 * Read-only map of the platform. The user adds twins, Things and ontologies to an initially empty
 * canvas and the relations among them are drawn automatically; nothing can be modified from here.
 *
 * Twins are drawn as boxes holding their members (see `overviewView.ts`). Like the knowledge graph
 * explorer, the scene keeps the whole view of what is on the canvas (with its index) and shows a part
 * of it: the added entities are always visible, and the rest (e.g. the members of a big twin) is
 * revealed with "+N" and hidden again with "−" or "×". Every change of what is visible is laid out
 * again by twins, so boxes never overlap.
 */
export class OverviewScene extends SceneObjectBase<OverviewSceneState> {
  static Component = ({ model }: SceneComponentProps<OverviewScene>) => <OverviewRenderer model={model} />;

  private abortController = new AbortController();
  /** Graph changes run one after another, so a layout is not overwritten by an older change. */
  private pendingChange: Promise<void> = Promise.resolve();
  private entityGraph: { nodes: OverviewNode[]; edges: Array<Edge<OverviewEdgeData>> } = { nodes: [], edges: [] };
  private view: CanvasView = { nodes: [], edges: [], rootIds: new Set(), occurrences: new Map(), referencedBoxes: new Map() };
  private index?: GraphIndex;
  /** Size each node had in the last layout, to notice when React Flow measures a different one. */
  private laidOutSizes = new Map<string, { width: number; height: number }>();
  private relayoutTimeout?: ReturnType<typeof setTimeout>;
  /** Size the user gave to each twin box by resizing it; the layout keeps it until "Relayout". */
  private boxSizes = new Map<string, { width: number; height: number }>();
  /**
   * Resized boxes whose contents keep their arrangement: the layout moves each one as a whole instead
   * of laying its members out again. Showing or hiding something inside lays it out normally again.
   */
  private frozenBoxes = new Set<string>();
  /** Whether the last layout framed the view: the relayout that follows a measurement does the same. */
  private lastLayoutFitView = true;
  /** Twins the Things service has no TD for: not an error, and not worth asking for again. */
  private twinsWithoutThing = new Set<string>();

  public getIndex = () => this.index;
  /** One node per entity on the canvas, with every relation: what the details panel describes. */
  public getEntityGraph = () => this.entityGraph;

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
      centerRequest: null,
      autoRefreshInterval: '5s',
      isRefreshingStates: false,
      ...initialState,
    });

    this.addActivationHandler(() => {
      this.abortController = new AbortController();
      this.loadKnownTwinIds();
      let stopTimer = this.startAutoRefresh();
      const subscription = this.subscribeToState((next, previous) => {
        if (next.autoRefreshInterval !== previous.autoRefreshInterval) {
          stopTimer();
          stopTimer = this.startAutoRefresh();
        }
      });
      return () => {
        subscription.unsubscribe();
        stopTimer();
        this.abortController.abort();
        clearTimeout(this.relayoutTimeout);
      };
    });
  }

  public setAutoRefreshInterval = (interval: string): void => this.setState({ autoRefreshInterval: interval });

  /** Starts the timer for the current interval and returns the function that stops it. */
  private startAutoRefresh(): () => void {
    const { autoRefreshInterval } = this.state;
    if (!autoRefreshInterval) {
      return () => {};
    }
    const timer = setInterval(() => {
      // Overlapping reloads would pile up on a slow server
      if (!this.state.isRefreshingStates) {
        void this.refreshVisibleThingStates();
      }
    }, rangeUtil.intervalToMs(autoRefreshInterval));
    return () => clearInterval(timer);
  }

  /**
   * Reloads the live state (`/things/{id}/state`) of the Things currently on the canvas, and nothing else.
   * Twin graphs are never rebuilt here: doing it every few seconds would be far too costly, and TDs are
   * assumed not to change until the page is reloaded. A failed request keeps the previous value; the
   * next reload tries again.
   */
  public refreshVisibleThingStates = async (): Promise<void> => {
    const { signal } = this.abortController;
    const { data, errors } = this.state;
    const ids = [...new Set(
      this.state.nodes.filter((n) => n.data.kind === 'thing' || n.data.kind === 'connection').map((n) => n.data.entityNodeId)
    )].filter((id) => !errors[id] && !data.contextualIds[id] && !this.twinsWithoutThing.has(id));
    if (!ids.length) {
      return;
    }

    this.setState({ isRefreshingStates: true });
    try {
      const results = await Promise.allSettled(ids.map((id) => thingService.getThingStateById(id, false, signal)));
      if (signal.aborted) {
        return;
      }
      const current = this.state.data.thingStates;
      const merged = { ...current };
      let changed = false;
      results.forEach((result, i) => {
        const values = result.status === 'fulfilled' ? propertyValuesOf(result.value?.data) : undefined;
        if (values && JSON.stringify(values) !== JSON.stringify(current[ids[i]])) {
          merged[ids[i]] = values;
          changed = true;
        }
      });
      if (changed) {
        this.setData({ ...this.state.data, thingStates: merged });
        this.enqueue(() => this.syncVisibleGraph());
      }
    } finally {
      if (this.isActive) {
        this.setState({ isRefreshingStates: false });
      }
    }
  };

  /** Adds a twin. Its members are shown at once when there are few; otherwise they wait behind "+N". */
  addTwin = (twinId: string) => {
    if (this.state.canvas.twins.includes(twinId)) {
      return this.focusEntity(twinId);
    }
    this.setState({ canvas: { ...this.state.canvas, twins: [...this.state.canvas.twins, twinId] } });
    if (this.state.data.twinMembers[twinId]) {
      this.enqueue(() => this.syncVisibleGraph());
    } else {
      this.loadTwin(twinId, { autoExpand: true });
    }
  };

  /**
   * Loads the members and the graph of a twin. Added twins may show their members right away;
   * embedded twins start collapsed, so opening a twin does not load a whole hierarchy at once.
   */
  private async loadTwin(twinId: string, { autoExpand }: { autoExpand: boolean }) {
    const { signal } = this.abortController;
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
      const twinGraph = twinExport
        ? await parseTwinGraph(twinExport, members.filter((m) => m.thingId !== twinId)).catch(() => undefined)
        : undefined;
      this.setData({
        ...this.state.data,
        twinMembers: { ...this.state.data.twinMembers, [twinId]: memberIds },
        memberNames: { ...this.state.data.memberNames, ...memberNames },
        twinGraphs: twinGraph ? { ...this.state.data.twinGraphs, [twinId]: twinGraph } : this.state.data.twinGraphs,
      });
      this.stopLoading(twinId);
      this.enqueue(() => this.syncVisibleGraph());
      if (autoExpand && memberIds.length <= AUTO_EXPAND_MAX_MEMBERS) {
        this.enqueue(() => this.expandStep(twinId, 'member'));
      }
    } catch (err) {
      this.stopLoading(twinId);
      this.failLoading(twinId, describeApiError(err, 'Could not load the things of the twin'), `Failed to load twin ${twinId}`);
      this.enqueue(() => this.syncVisibleGraph());
    }
  }

  /**
   * Lists the ids of every twin of the platform: the members API does not say which members are
   * twins, and those are drawn as boxes inside their twin. Without it, embedded twins are plain cards.
   */
  private async loadKnownTwinIds() {
    const { signal } = this.abortController;
    const knownTwinIds: Record<string, true> = {};
    try {
      for (let page = 1; ; page++) {
        const { items } = await twinsService.getTwins({ page, pageSize: TWIN_IDS_PAGE_SIZE }, signal);
        items.forEach((twin: ItemTwin) => (knownTwinIds[twin.id] = true));
        if (items.length < TWIN_IDS_PAGE_SIZE) {
          break;
        }
      }
    } catch (err) {
      if (!signal.aborted) {
        console.error('Could not list the twins: embedded twins will be drawn as cards', err);
      }
      return;
    }
    if (!signal.aborted) {
      this.setData({ ...this.state.data, knownTwinIds });
      this.enqueue(() => this.syncVisibleGraph());
    }
  }

  /**
   * Adds a Thing (or Connection), or shows it if it was a hidden member of a twin. The lists already
   * return the whole TD, which seeds the cache.
   */
  addThing = (thingId: string, thing?: WoTThing) => {
    if (this.visibleOccurrence(thingId)) {
      return this.focusEntity(thingId);
    }
    if (thing) {
      this.setData({ ...this.state.data, thingDescriptions: { ...this.state.data.thingDescriptions, [thingId]: thing } });
    }
    this.setState({ canvas: { ...this.state.canvas, things: [...this.state.canvas.things, thingId] } });
    this.enqueue(() => this.syncVisibleGraph());
  };

  addOntology = (ontology: ItemOntology) => {
    if (this.state.canvas.ontologies.includes(ontology.id)) {
      return this.focusEntity(ontologyNodeId(ontology.id));
    }
    const classIds = (ontology.thingsOfOntology ?? []).map(classIdOf).filter((id): id is string => !!id);
    this.setData({ ...this.state.data, ontologyClasses: { ...this.state.data.ontologyClasses, [ontology.id]: classIds } });
    this.setState({ canvas: { ...this.state.canvas, ontologies: [...this.state.canvas.ontologies, ontology.id] } });
    this.enqueue(() => this.syncVisibleGraph());
  };

  /** Removes an added entity from the canvas; whatever was only shown because of it goes too. */
  removeNode = (nodeId: string) => {
    const entityNodeId = this.view.nodes.find((n) => n.id === nodeId)?.data.entityNodeId ?? nodeId;
    const { canvas } = this.state;
    const without = (ids: string[]) => ids.filter((id) => id !== entityNodeId);
    this.setState({
      canvas: {
        twins: without(canvas.twins),
        things: without(canvas.things),
        ontologies: canvas.ontologies.filter((id) => ontologyNodeId(id) !== entityNodeId),
      },
    });
    this.enqueue(() => this.syncVisibleGraph());
  };

  clearCanvas = () => {
    // The fetched data is kept: re-adding an entity is then instant
    this.boxSizes.clear();
    this.frozenBoxes.clear();
    this.setState({ canvas: EMPTY_CANVAS, nodes: [], edges: [], selectedNodeId: null });
    this.enqueue(() => this.syncVisibleGraph());
  };

  expandNode = (nodeId: string, predicate?: string) => this.enqueue(() => this.expandStep(nodeId, predicate));
  collapseNode = (nodeId: string) => this.enqueue(() => this.hideFromView(nodeId, 'children'));
  /** "×" of a node: an added entity leaves the canvas, anything else is just hidden. */
  hideNode = (nodeId: string) => (this.view.rootIds.has(nodeId) ? this.removeNode(nodeId) : this.enqueue(() => this.hideFromView(nodeId, 'node')));

  /**
   * Selects a node for the details panel. React Flow's own selection follows, so a node selected from
   * outside the canvas (the panel, "Go to twin box") looks selected too.
   */
  selectNode = (nodeId: string | null) =>
    this.setState({
      selectedNodeId: nodeId,
      nodes: this.state.nodes.map((n) => (!!n.selected === (n.id === nodeId) ? n : { ...n, selected: n.id === nodeId })),
    });

  /** Selects a node and moves the view onto it (the move itself is done by the renderer). */
  centerOn = (nodeId: string) => {
    this.selectNode(nodeId);
    this.setState({ centerRequest: { nodeId, version: (this.state.centerRequest?.version ?? 0) + 1 } });
  };

  /** From a reference card, goes to the box of the twin it stands for (drawn apart from its parents). */
  goToReferencedBox = (referenceId: string) => {
    const boxId = this.view.referencedBoxes.get(referenceId);
    if (boxId) {
      this.centerOn(boxId);
    }
  };

  /** Selects the first visible node of an entity (the details panel and the lists speak in entities). */
  focusEntity = (entityNodeId: string) => {
    const nodeId = this.visibleOccurrence(entityNodeId);
    if (nodeId) {
      this.selectNode(nodeId);
    }
  };

  onNodesChange = (changes: NodeChange[]) => {
    this.setState({ nodes: applyNodeChanges(changes, this.state.nodes) });
    if (changes.some((c) => (c.type === 'position' && c.dragging === false) || c.type === 'dimensions')) {
      this.reroute();
    }
    // Sizes changed by the resizer of a box are handled by `resizeBox` once the user lets go
    if (changes.some((c) => c.type === 'dimensions' && c.resizing === undefined && this.differsFromLayout(c.id))) {
      this.scheduleRelayout();
    }
  };

  setEdgeBend = (edgeId: string, bend: Bend | null) => {
    this.setState({ edges: this.state.edges.map((e) => (e.id === edgeId ? { ...e, data: { ...e.data!, bend: bend ?? undefined } } : e)) });
    if (!bend) {
      this.reroute();
    }
  };

  /**
   * Keeps the size the user gave to a twin box. Its members stay where they are (rearranging them
   * while resizing was disorienting) and the box never gets smaller than them; the boxes around it
   * move (or grow, when it is nested) to make room.
   */
  resizeBox = (boxId: string, size: { width: number; height: number }) => {
    this.boxSizes.set(boxId, size);
    this.frozenBoxes.add(boxId);
    // The user is working on that box: the view stays where it is
    this.enqueue(() => this.layoutVisible({ fitView: false }));
  };

  /** Lays everything out from scratch: edge bends and box sizes chosen by hand are dropped. */
  relayout = () =>
    this.enqueue(async () => {
      this.boxSizes.clear();
      this.frozenBoxes.clear();
      this.setState({ edges: this.state.edges.map(withoutBend) });
      await this.layoutVisible();
    });

  private enqueue(change: () => Promise<void> | void) {
    this.pendingChange = this.pendingChange.then(change).catch((err) => console.error('Could not update the overview graph', err));
    return this.pendingChange;
  }

  private visibleOccurrence(entityNodeId: string): string | undefined {
    const visible = new Set(this.state.nodes.map((n) => n.id));
    return (this.view.occurrences.get(entityNodeId) ?? []).find((id) => visible.has(id));
  }

  /**
   * Rebuilds the whole view from the canvas and the fetched data, then updates the visible part:
   * nodes that no longer exist go away, the added entities appear, and the rest stays as it was.
   */
  private async syncVisibleGraph() {
    const { canvas, data, loadingIds, errors } = this.state;
    this.entityGraph = buildOverviewGraph(canvas, data, { loadingIds: new Set(loadingIds), errors });
    this.view = buildCanvasView(this.entityGraph, canvas, data);
    this.index = buildIndex(this.view.nodes, this.view.edges);

    const known = new Set(this.view.nodes.map((n) => n.id));
    // An entity can change form inside a box (e.g. a nested twin box becomes a reference card once a
    // second twin holds it too): what was shown there stays shown in its new form
    const inSameBox = (previous: OverviewViewNode) =>
      this.view.nodes.find((n) => n.data.entityNodeId === previous.data.entityNodeId && n.parentId === previous.parentId)?.id;
    const stillShown = this.state.nodes
      .flatMap((n) => [known.has(n.id) ? n.id : undefined, inSameBox(n)])
      .filter((id): id is string => !!id);
    const visible = new Set([...stillShown, ...this.view.rootIds]);
    await this.showOnly(visible);
    this.fetchMissingDescriptions();
    this.loadVisibleTwins();
  }

  /** Embedded twins whose box has just become visible need their own members to be expanded. */
  private loadVisibleTwins() {
    const { data, loadingIds, errors } = this.state;
    for (const node of this.state.nodes) {
      const twinId = node.data.entityNodeId;
      if (node.type === TWIN_BOX && !data.twinMembers[twinId] && !loadingIds.includes(twinId) && !errors[twinId]) {
        this.loadTwin(twinId, { autoExpand: false });
      }
    }
  }

  /** Shows the hidden children of a node (only those related by `predicate`, when given). */
  private async expandStep(nodeId: string, predicate?: string) {
    if (!this.index) {
      return;
    }
    // Only which nodes it reveals is used: where they go is decided by the layout
    const result = await getExpandedGraph(nodeId, this.state.nodes, this.state.edges, this.index, undefined, predicate);
    if (result.hasChanges) {
      await this.showOnly(new Set(result.nodes.map((n) => n.id)));
      this.fetchMissingDescriptions();
      this.loadVisibleTwins();
    }
  }

  private async hideFromView(nodeId: string, mode: 'children' | 'node') {
    if (!this.index) {
      return;
    }
    const { removed } = computeRemoval(nodeId, this.state.nodes, this.index, mode);
    // The added entities stay, and so do the boxes that hold them
    const kept = new Set([...this.view.rootIds].flatMap((id) => [id, ...ancestorsOf(id, this.view.nodes)]));
    const hidden = new Set([...removed].filter((id) => !kept.has(id)));
    if (hidden.size === 0) {
      return;
    }
    const visible = this.state.nodes.map((n) => n.id).filter((id) => !hidden.has(id) && !ancestorsOf(id, this.view.nodes).some((a) => hidden.has(a)));
    if (this.state.selectedNodeId && !visible.includes(this.state.selectedNodeId)) {
      this.setState({ selectedNodeId: null });
    }
    await this.showOnly(new Set(visible));
  }

  /**
   * Makes exactly `ids` visible (plus the boxes that hold them or that they reference), in view order
   * so parents come before children, and lays the graph out again when that set changed.
   */
  private async showOnly(ids: Set<string>) {
    // A reference card comes with the box it stands for (drawn outside its parents)
    for (const id of [...ids]) {
      const box = this.view.referencedBoxes.get(id);
      if (box) {
        ids.add(box);
      }
    }
    for (const id of [...ids]) {
      ancestorsOf(id, this.view.nodes).forEach((ancestor) => ids.add(ancestor));
    }
    const previous = new Map(this.state.nodes.map((n) => [n.id, n]));
    const changed = ids.size !== previous.size || [...ids].some((id) => !previous.has(id));
    if (changed) {
      this.unfreezeBoxesAround(
        [...ids].filter((id) => !previous.has(id)),
        [...previous.keys()].filter((id) => !ids.has(id)),
        [...previous.values()]
      );
    }

    const nodes = this.withHiddenCounts(
      this.view.nodes
        .filter((n) => ids.has(n.id))
        .map((n) => {
          const old = previous.get(n.id);
          return old ? { ...n, position: old.position, width: old.width, height: old.height, style: old.style } : n;
        })
    );
    const selectedNodeId = ids.has(this.state.selectedNodeId ?? '') ? this.state.selectedNodeId : null;
    this.setState({ nodes, edges: this.visibleEdges(nodes), selectedNodeId });

    if (changed) {
      await this.layoutVisible();
    } else {
      this.reroute();
    }
  }

  /** Boxes that gained or lost members are laid out normally again (they keep their size as a minimum). */
  private unfreezeBoxesAround(addedIds: string[], removedIds: string[], previousNodes: OverviewViewNode[]) {
    const touched = new Set([
      ...addedIds.flatMap((id) => ancestorsOf(id, this.view.nodes)),
      ...removedIds.flatMap((id) => ancestorsOf(id, previousNodes)),
    ]);
    touched.forEach((boxId) => this.frozenBoxes.delete(boxId));
  }

  /** Size of a frozen box: the one the user gave it, grown to hold its members where they are. */
  private frozenBoxSize(boxId: string): { width: number; height: number } {
    const requested = this.boxSizes.get(boxId) ?? { width: TWIN_BOX_MIN_WIDTH, height: TWIN_BOX_HEADER_HEIGHT };
    let { width, height } = requested;
    for (const child of this.state.nodes.filter((n) => n.parentId === boxId)) {
      width = Math.max(width, child.position.x + (child.width ?? NODE_DEFAULT_WIDTH) + BOX_PADDING.side);
      height = Math.max(height, child.position.y + (child.height ?? estimateNodeHeight(child.data)) + BOX_PADDING.side);
    }
    return { width, height };
  }

  /**
   * Lays out the visible nodes by twins: every box is laid out on its own, from the inside out, and
   * sized to its contents. Nodes not measured yet use an estimate; `onNodesChange` lays out again once
   * React Flow measures them. `fitView` frames the result afterwards.
   */
  private async layoutVisible({ fitView = true }: { fitView?: boolean } = {}) {
    const { nodes, edges } = this.state;
    if (!nodes.length) {
      return;
    }
    this.lastLayoutFitView = fitView;
    const parents = new Set(nodes.map((n) => n.parentId));
    // A collapsed box is just its header: a size chosen by hand only applies while it shows members
    for (const node of nodes) {
      if (node.type === TWIN_BOX && !parents.has(node.id)) {
        this.boxSizes.delete(node.id);
        this.frozenBoxes.delete(node.id);
      }
    }
    const fixedSizes = new Map<string, { width: number; height: number }>();
    const isFixedGroup = (node: Node) => this.frozenBoxes.has(node.id) && parents.has(node.id);
    const sizeOf = (node: Node): { width: number; height: number } => {
      const viewNode = node as OverviewViewNode;
      const isBox = viewNode.type === TWIN_BOX;
      if (isFixedGroup(node)) {
        fixedSizes.set(node.id, this.frozenBoxSize(node.id));
      }
      const size = fixedSizes.get(node.id) || (isBox && this.boxSizes.get(node.id)) || {
        width: node.width ?? (isBox ? TWIN_BOX_MIN_WIDTH : NODE_DEFAULT_WIDTH),
        height: node.height ?? (isBox ? TWIN_BOX_HEADER_HEIGHT : estimateNodeHeight(viewNode.data)),
      };
      this.laidOutSizes.set(node.id, size);
      return size;
    };
    this.laidOutSizes.clear();
    const { positions, groupSizes } = await applyElkCompoundLayout(nodes, edges.filter((e) => e.data?.kind !== 'member'), {
      sizeOf,
      padding: BOX_PADDING,
      minGroupSize: { width: TWIN_BOX_MIN_WIDTH, height: TWIN_BOX_HEADER_HEIGHT },
      groupMinSizeOf: (node) => this.boxSizes.get(node.id),
      isFixedGroup,
    });

    // A box with visible members takes the size the layout gave it (a frozen one, the size that holds
    // its members as they are); a collapsed one keeps the size the user gave it, or sizes itself.
    // Boxes inside a frozen box were not laid out: they keep the size they had.
    const insideFrozenBox = (n: OverviewViewNode) => ancestorsOf(n.id, nodes).some((id) => fixedSizes.has(id));
    this.setState({
      nodes: this.state.nodes.map((n) => {
        const size = groupSizes.get(n.id) ?? fixedSizes.get(n.id) ?? (n.type === TWIN_BOX ? this.boxSizes.get(n.id) : undefined);
        if (size) {
          return { ...n, style: { ...n.style, ...size }, width: size.width, height: size.height };
        }
        if (insideFrozenBox(n)) {
          return n;
        }
        return n.type === TWIN_BOX && n.style ? { ...n, style: undefined, width: undefined, height: undefined } : n;
      }),
    });
    await animateNodePositions(() => this.state.nodes, (next) => this.setState({ nodes: next }), positions);
    this.reroute();
    if (fitView) {
      this.setState({ layoutVersion: this.state.layoutVersion + 1 });
    }
  }

  /** Whether a node measured by React Flow is not the size the last layout assumed (boxes size themselves). */
  private differsFromLayout(nodeId: string): boolean {
    const node = this.state.nodes.find((n) => n.id === nodeId);
    const laidOut = this.laidOutSizes.get(nodeId);
    if (!node || !laidOut || node.width == null || node.height == null) {
      return false;
    }
    return Math.abs(node.width - laidOut.width) > RELAYOUT_SIZE_TOLERANCE || Math.abs(node.height - laidOut.height) > RELAYOUT_SIZE_TOLERANCE;
  }

  /** Several nodes are measured in a row: lay out once they are all done. */
  private scheduleRelayout() {
    clearTimeout(this.relayoutTimeout);
    // It completes the last layout, so it frames the view only if that one did (not after a resize)
    const fitView = this.lastLayoutFitView;
    this.relayoutTimeout = setTimeout(() => this.enqueue(() => this.layoutVisible({ fitView })), 120);
  }

  /** Recounts the "+N" of every visible node. */
  private withHiddenCounts(nodes: OverviewViewNode[]): OverviewViewNode[] {
    const visible = new Set(nodes.map((n) => n.id));
    return nodes.map((n) => {
      const hiddenChildren = this.index ? countHidden(n.id, visible, this.index) : 0;
      return n.data.hiddenChildren === hiddenChildren ? n : { ...n, data: { ...n.data, hiddenChildren } };
    });
  }

  /** Edges of the whole view between visible nodes, keeping the bends of the ones already drawn. */
  private visibleEdges(nodes: OverviewViewNode[]): OverviewViewEdge[] {
    const visible = new Set(nodes.map((n) => n.id));
    const drawn = new Map(this.state.edges.map((e) => [e.id, e.data]));
    return this.view.edges
      .filter((e) => visible.has(e.source) && visible.has(e.target))
      .map((e) => (drawn.has(e.id) ? { ...e, data: { ...drawn.get(e.id), ...e.data! } } : e));
  }

  /**
   * Fetches the TDs of the visible Things that are not cached yet, so big twins do not load every
   * member up front. A failure is kept on its nodes; the others still load.
   *
   * A twin member whose TD does not exist (404) is not an error: twins may hold contextual nodes
   * with no Thing behind them, and the backend does not flag them in any other way. Neither is a twin
   * whose TD cannot be read: its box is drawn from its members, and the Twins service does not always
   * create the Thing of a twin (the Things service then answers with a 500, not a 404).
   */
  private async fetchMissingDescriptions() {
    const { signal } = this.abortController;
    const { data, loadingIds, errors } = this.state;
    const missing = [...new Set(
      this.state.nodes.filter((n) => n.data.kind !== 'ontology' && n.data.kind !== 'context').map((n) => n.data.entityNodeId)
    )].filter((id) => !data.thingDescriptions[id] && !loadingIds.includes(id) && !errors[id] && !this.twinsWithoutThing.has(id));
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
    const knownTwins = new Set(this.state.nodes.filter((n) => n.data.kind === 'twin').map((n) => n.data.entityNodeId));
    const fetched: Record<string, WoTThing> = {};
    const contextual: Record<string, true> = {};
    const failed: Record<string, string> = {};
    results.forEach((result, i) => {
      const id = missing[i];
      if (result.status === 'fulfilled') {
        fetched[id] = result.value;
      } else if (knownTwins.has(id)) {
        console.warn(`Twin ${id} has no readable Thing Description`, result.reason);
        this.twinsWithoutThing.add(id);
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

  /**
   * Bends edges around the cards they would cross. Positions inside a box are relative to it, so the
   * cards are given in canvas coordinates; boxes are not obstacles (edges run inside them).
   */
  private reroute() {
    const absolute = absolutePositions(this.state.nodes);
    const boxes = new Set(this.state.nodes.map((n) => n.parentId).filter(Boolean));
    const cards = this.state.nodes.filter((n) => !boxes.has(n.id)).map((n) => ({ ...n, position: absolute.get(n.id)! }));
    const edges = routeEdges(cards, this.state.edges);
    if (edges !== this.state.edges) {
      this.setState({ edges });
    }
  }
}

/** Canvas position of every node, adding up the positions of the boxes it is in. */
function absolutePositions(nodes: OverviewViewNode[]): Map<string, XYPosition> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const absolute = new Map<string, XYPosition>();
  const resolve = (node: OverviewViewNode): XYPosition => {
    const known = absolute.get(node.id);
    if (known) {
      return known;
    }
    const parent = node.parentId ? byId.get(node.parentId) : undefined;
    const origin = parent ? resolve(parent) : { x: 0, y: 0 };
    const position = { x: origin.x + node.position.x, y: origin.y + node.position.y };
    absolute.set(node.id, position);
    return position;
  };
  nodes.forEach(resolve);
  return absolute;
}
