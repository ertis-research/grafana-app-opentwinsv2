import { SceneObjectBase, SceneObjectState } from '@grafana/scenes';
import { AppEvents } from '@grafana/data';
import { config, getAppEvents, locationService } from '@grafana/runtime';
import {
  applyEdgeChanges,
  applyNodeChanges,
  Connection,
  Edge,
  EdgeChange,
  MarkerType,
  Node,
  NodeChange,
  XYPosition,
} from 'reactflow';

import { TwinFormRenderer } from './TwinFormRenderer';
import {
  addLinkToThing,
  canHoldLinks,
  dropLinksTo,
  getPendingThingLinkUpdates,
  PendingThingLinkUpdate,
  removeLinkFromThing,
  retargetLinks,
} from './thingLinks';
import {
  ExistingThingNodeData,
  HelpTopic,
  LinkOrigin,
  OntologyRelationOption,
  RelationType,
  STRUCTURAL_RELATION_PREDICATES,
  TwinEdgeData,
  TwinFlowEdge,
  TwinFlowNode,
  TwinFormMode,
  TwinNodeData,
  TwinNodeKind,
  WoTLink,
} from './twinForm.types';
import {
  buildThingDescription,
  buildTwinGraph,
  findTwinDraftProblems,
  thingDescriptionToDraft,
  toOntologyPredicate,
  toOntologyTypeId,
} from './twinJsonLd';
import { thingService, ThingSummary } from 'services/thingService';
import { twinsService } from 'services/twinsService';
import { ontologyService } from 'services/ontologyService';
import { parseJsonLdGraph } from 'components/Graph/knowledgeGraph/jsonLdGraphParser';
import { labelFromId } from 'components/Graph/knowledgeGraph/iri';
import { EdgeType } from 'components/Graph/core/edges/edgeTypes';
import { Bend, withoutBend } from 'components/Graph/core/edges/edgeGeometry';
import { animateNodePositions, applyElkLayout } from 'components/Graph/core/layout';
import { JsonLdGraph } from 'types/jsonLd.types';
import { WoTThing } from 'types/wot.types';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from '../../../app-constants';

const THINGS_PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 400;
const NODE_GRID = { columns: 4, width: 260, height: 220, origin: 80 };
/** Rough size of a form node, used to center it before React Flow has measured it. */
const NODE_SIZE = { width: 240, height: 180 };

/** True for a new Thing or context node the user added but did not fill in nor relate. */
function isBlankDraftNode(node: TwinFlowNode, edges: TwinFlowEdge[]): boolean {
  const data = node.data;
  const isUntouched =
    !data.entityId.trim() &&
    !data.label.trim() &&
    !data.typeNodeIds?.length &&
    !edges.some((e) => e.source === node.id || e.target === node.id);
  if (data.kind === TwinNodeKind.NEW_THING) {
    return (
      isUntouched &&
      !data.description.trim() &&
      data.properties.length + data.actions.length + data.events.length + data.links.length === 0
    );
  }
  if (data.kind === TwinNodeKind.CONTEXT) {
    return isUntouched && !data.contextType.trim() && data.properties.length === 0;
  }
  return false;
}

/** Converts a registered Thing Description into the read-only data shown for existing Things. */
function toExistingThingData(td: WoTThing, thingId: string): ExistingThingNodeData {
  return {
    kind: TwinNodeKind.EXISTING_THING,
    entityId: td.id ?? thingId,
    label: td.title || td.id || thingId,
    description: td.description,
    properties: td.properties ?? {},
    actions: td.actions ?? {},
    events: td.events ?? {},
    links: (td.links ?? []).filter((link: WoTLink) => !!link?.href),
    pendingLinks: [],
  };
}

/** Ontology node listed in the sidebar of the ontology mode. */
export interface OntologyTemplateSummary {
  nodeId: string;
  label: string;
  typeId: string;
  types: string[];
  color: string;
}

/** Relationship being created or edited in the relationship modal. */
export interface RelationDraft {
  source: string;
  /** Empty until the user picks it, when the modal was opened from a node (`canChooseTarget`). */
  target: string;
  /** Opened from the node menu or inspector: the target is picked in the modal instead of by dragging. */
  canChooseTarget?: boolean;
  editingEdgeId?: string;
  relationType: RelationType;
  predicate: string;
  isBidirectional: boolean;
  /** Store the relationship as a WoT link of the Things (a real domain relationship). */
  isLink: boolean;
  /** Ontology mode only: predicates the ontology defines between both templates. */
  ontologyOptions?: OntologyRelationOption[];
}

/** Instance being created in the "Create instance" modal. */
export interface InstanceDraft {
  templateNodeId: string;
  entityId: string;
  label: string;
}

/** Registered Thing shown in the preview modal before adding it to the twin. */
export interface ThingPreview {
  thingId: string;
  isLoading: boolean;
  data?: ExistingThingNodeData;
  error?: string;
}

/** Thing Description being pasted in the "Import Thing Description" modal. */
export interface ThingImportDraft {
  /** New Thing whose definition is replaced by the pasted Thing Description. */
  nodeId: string;
  text: string;
  error?: string;
}

export interface TwinFormSceneState extends SceneObjectState {
  mode: TwinFormMode;
  twinId: string;
  nodes: TwinFlowNode[];
  edges: TwinFlowEdge[];
  selectedNodeId?: string;

  // Existing Things palette (scratch mode)
  thingSummaries: ThingSummary[];
  thingSearch: string;
  thingPage: number;
  hasMoreThings: boolean;
  isLoadingThings: boolean;
  /** Things whose Thing Description is being fetched to add them to the canvas. */
  addingThingIds: string[];

  // Ontology mode
  ontologyId?: string;
  isLoadingOntology: boolean;
  ontologyTemplates: OntologyTemplateSummary[];
  /** Ontology relationships between the templates currently drawn on the canvas (display only). */
  templateEdges: Edge[];
  showOntologyLayer: boolean;
  templateSearch: string;

  relationDraft?: RelationDraft;
  instanceDraft?: InstanceDraft;
  thingImport?: ThingImportDraft;
  thingPreview?: ThingPreview;

  isJsonLdOpen: boolean;
  isSaving: boolean;
  /** True while the automatic layout is computed and animated. */
  isRelayouting: boolean;
  /**
   * Manual bends of the edges the canvas derives from node data ("@type" and "instance of"),
   * by edge ID: those edges are not stored in `edges`, so their bend is kept here.
   */
  derivedEdgeBends: Record<string, Bend>;

  /** Whether the "How to build a twin" help panel is open, and the section to show expanded. */
  isHelpOpen: boolean;
  helpTopic?: HelpTopic;
}

const createInitialState = (): TwinFormSceneState => ({
  mode: TwinFormMode.SCRATCH,
  twinId: '',
  nodes: [],
  edges: [],
  thingSummaries: [],
  thingSearch: '',
  thingPage: 1,
  hasMoreThings: true,
  isLoadingThings: false,
  addingThingIds: [],
  isLoadingOntology: false,
  ontologyTemplates: [],
  templateEdges: [],
  showOntologyLayer: true,
  templateSearch: '',
  isJsonLdOpen: false,
  isSaving: false,
  isRelayouting: false,
  derivedEdgeBends: {},
  isHelpOpen: false,
});

/** Extracts the most useful message from a BackendSrv / fetch error. */
function describeApiError(error: any, fallback: string): string {
  if (typeof error?.data === 'string' && error.data.trim()) {
    return error.data;
  }
  return error?.data?.message || error?.data?.title || error?.message || fallback;
}

/** Relationship type implied by the `rel` of a link (structural predicates keep their semantics). */
function relationTypeOfPredicate(predicate: string): RelationType {
  if (predicate === STRUCTURAL_RELATION_PREDICATES[RelationType.AGGREGATION]) {
    return RelationType.AGGREGATION;
  }
  if (predicate === STRUCTURAL_RELATION_PREDICATES[RelationType.COMPOSITION]) {
    return RelationType.COMPOSITION;
  }
  return RelationType.ASSOCIATIVE;
}

/**
 * BackendSrv already shows a Grafana alert for failed non-GET requests to local URLs (such as the
 * plugin proxy), so publishing another one for them would show the same error twice.
 */
function isAlreadyAlertedByGrafana(error: any): boolean {
  const method = error?.config?.method;
  return typeof error?.status === 'number' && typeof method === 'string' && method.toUpperCase() !== 'GET';
}

function isAbortError(error: any): boolean {
  return error?.name === 'AbortError' || error?.name === 'CanceledError';
}

/**
 * Visual appearance of a relationship edge, derived from its data. WoT links (real domain
 * relationships stored in the Things) use the accent color and a link mark; links that are not
 * stored yet are dashed.
 */
function relationEdgeAppearance(data: TwinEdgeData): Partial<TwinFlowEdge> {
  const colors = config.theme2.colors;
  const color = data.disabled ? colors.text.disabled : data.isAuto ? colors.primary.text : colors.text.maxContrast;
  const marker = { type: MarkerType.ArrowClosed, color, width: 20, height: 20 };
  return {
    type: EdgeType.FLOATING,
    label: data.isAuto ? `\u{1F517} ${data.predicate}` : data.predicate,
    style: {
      stroke: color,
      strokeWidth: data.relationType === RelationType.COMPOSITION ? 2.5 : 1.5,
      strokeDasharray: data.isAuto && data.linkOrigin !== LinkOrigin.SAVED ? '6,4' : undefined,
      opacity: data.disabled ? 0.45 : 1,
    },
    labelStyle: { opacity: data.disabled ? 0.45 : 1, ...(data.isAuto && !data.disabled ? { fill: color } : {}) },
    markerEnd: marker,
    markerStart: data.isBidirectional ? marker : undefined,
  };
}

export class TwinFormScene extends SceneObjectBase<TwinFormSceneState> {
  static Component = TwinFormRenderer;

  private appEvents = getAppEvents();
  private elementCounter = 0;
  private thingsAbortController?: AbortController;
  private ontologyAbortController?: AbortController;
  private searchDebounceTimeout?: ReturnType<typeof setTimeout>;
  /** Node where the user started dragging a connection (React Flow may report it reversed). */
  private connectionStartNodeId: string | null = null;
  /** Whether React Flow already reported the current connection through `onConnect`. */
  private connectionHandled = false;
  /** Full parsed ontology: only part of it is drawn, but every node can be instantiated. */
  private ontologyGraph?: { nodesById: Map<string, TwinFlowNode>; edges: Edge[] };
  /** Ontology nodes drawn when the ontology was loaded, restored when the canvas is cleared. */
  private initialTemplates: TwinFlowNode[] = [];
  /** Center of the visible part of the canvas, in flow coordinates (provided by the canvas). */
  private getVisibleCenter?: () => XYPosition | undefined;

  public constructor(initialState: Partial<TwinFormSceneState> = {}) {
    super({ ...createInitialState(), ...initialState });

    this.addActivationHandler(() => {
      if (this.state.mode === TwinFormMode.SCRATCH && this.state.thingSummaries.length === 0) {
        this.loadThings(1);
      }
      return () => {
        this.thingsAbortController?.abort();
        this.ontologyAbortController?.abort();
        clearTimeout(this.searchDebounceTimeout);
      };
    });
  }

  private nextElementId(prefix: string): string {
    this.elementCounter += 1;
    return `${prefix}-${this.elementCounter}`;
  }

  /** Lets the canvas tell where the user is looking, so new nodes are placed in view. */
  public setVisibleCenterProvider = (provider?: () => XYPosition | undefined) => {
    this.getVisibleCenter = provider;
  };

  /**
   * Position for a node added without an explicit one (e.g. from the sidebar): centered on the part
   * of the canvas the user is looking at. Overlaps are fine, the node can be dragged away.
   */
  private nextNodePosition(): XYPosition {
    const center = this.getVisibleCenter?.();
    if (center) {
      return { x: center.x - NODE_SIZE.width / 2, y: center.y - NODE_SIZE.height / 2 };
    }
    const count = this.state.nodes.filter((n) => n.data.kind !== TwinNodeKind.ONTOLOGY_TEMPLATE).length;
    return {
      x: NODE_GRID.origin + (count % NODE_GRID.columns) * NODE_GRID.width,
      y: NODE_GRID.origin + Math.floor(count / NODE_GRID.columns) * NODE_GRID.height,
    };
  }

  private addNodes(newNodes: TwinFlowNode[], options: { select?: boolean } = {}) {
    const selectedNodeId = options.select && newNodes.length === 1 ? newNodes[0].id : this.state.selectedNodeId;
    const { nodes: kept, edges } = this.withoutAbandonedNode(selectedNodeId);
    const nodes = [...kept, ...newNodes];
    this.setState({ nodes, edges: this.syncLinkEdges(nodes, edges), selectedNodeId });
  }

  /**
   * A new Thing or context node that was added but left without any content (no ID, title,
   * affordances, types or relationships) is removed once the user moves on to something else,
   * so the canvas does not fill up with empty placeholders.
   */
  private withoutAbandonedNode(nextSelectedNodeId?: string): Pick<TwinFormSceneState, 'nodes' | 'edges'> {
    const { nodes, edges, selectedNodeId } = this.state;
    const previous = nodes.find((n) => n.id === selectedNodeId);
    if (!previous || previous.id === nextSelectedNodeId || !isBlankDraftNode(previous, edges)) {
      return { nodes, edges };
    }
    return { nodes: nodes.filter((n) => n.id !== previous.id), edges };
  }

  // ---------------------------------------------------------------------------
  // General
  // ---------------------------------------------------------------------------

  public onTwinIdChange = (twinId: string) => {
    this.setState({ twinId });
  };

  /** Switches between building from scratch and instantiating an ontology. Clears the canvas. */
  public setMode = (mode: TwinFormMode) => {
    if (mode === this.state.mode) {
      return;
    }
    this.ontologyAbortController?.abort();
    this.ontologyGraph = undefined;
    this.initialTemplates = [];
    this.setState({
      mode,
      nodes: [],
      edges: [],
      selectedNodeId: undefined,
      relationDraft: undefined,
      instanceDraft: undefined,
      ontologyId: undefined,
      ontologyTemplates: [],
      templateEdges: [],
      isLoadingOntology: false,
    });
    if (mode === TwinFormMode.SCRATCH && this.state.thingSummaries.length === 0) {
      this.loadThings(1);
    }
  };

  /**
   * Removes everything the user added (Twin ID, nodes and relationships) but keeps the mode and the
   * selected ontology, whose initial nodes are drawn again.
   */
  public clearDraft = () => {
    this.setState({
      twinId: '',
      nodes: this.initialTemplates,
      edges: [],
      templateEdges: this.templateEdgesFor(this.initialTemplates),
      selectedNodeId: undefined,
      relationDraft: undefined,
      instanceDraft: undefined,
      thingImport: undefined,
    });
  };

  /**
   * Returns the form to its initial state. The page scene is cached by Grafana while the app is open,
   * so without this a twin that was just created would still be shown the next time the form opens.
   * The Things list is dropped too, so it is reloaded with the Things created along with the twin.
   */
  private resetForm() {
    this.thingsAbortController?.abort();
    this.ontologyAbortController?.abort();
    clearTimeout(this.searchDebounceTimeout);
    this.ontologyGraph = undefined;
    this.initialTemplates = [];
    this.setState(createInitialState());
  }

  /** Errors are shown as Grafana alerts, like the ones BackendSrv shows for failed requests. */
  private showError(message: string, cause?: unknown) {
    if (cause !== undefined && isAlreadyAlertedByGrafana(cause)) {
      return;
    }
    this.appEvents.publish({ type: AppEvents.alertError.name, payload: ['Something went wrong', message] });
  }

  /** Opens the help panel, optionally at the section that explains `topic`. */
  public openHelp = (topic?: HelpTopic) => {
    this.setState({ isHelpOpen: true, helpTopic: topic });
  };

  public closeHelp = () => {
    this.setState({ isHelpOpen: false, helpTopic: undefined });
  };

  public toggleJsonLd = () => {
    this.setState({ isJsonLdOpen: !this.state.isJsonLdOpen });
  };

  /** JSON-LD that will be sent to the API for the current draft (also shown in the preview). */
  public buildJsonLd = (): JsonLdGraph => buildTwinGraph(this.state.mode, this.state.nodes, this.state.edges);

  public getDraftProblems = (): string[] =>
    findTwinDraftProblems({
      mode: this.state.mode,
      twinId: this.state.twinId,
      ontologyId: this.state.ontologyId,
      nodes: this.state.nodes,
    });

  // ---------------------------------------------------------------------------
  // Existing Things palette
  // ---------------------------------------------------------------------------

  private async loadThings(page: number) {
    this.thingsAbortController?.abort();
    const abortController = new AbortController();
    this.thingsAbortController = abortController;
    this.setState({ isLoadingThings: true });

    try {
      const response = await thingService.getThingsSummary(
        { page, pageSize: THINGS_PAGE_SIZE, search: this.state.thingSearch.trim() || undefined },
        abortController.signal
      );
      const items = response.items;
      this.setState({
        thingSummaries: page === 1 ? items : [...this.state.thingSummaries, ...items],
        thingPage: page,
        hasMoreThings: response.totalPages ? page < response.totalPages : items.length === THINGS_PAGE_SIZE,
        isLoadingThings: false,
      });
    } catch (error) {
      if (isAbortError(error)) {
        return;
      }
      this.setState({ isLoadingThings: false });
      this.showError(describeApiError(error, 'Could not load the available Things.'), error);
    }
  }

  public onThingSearchChange = (thingSearch: string) => {
    this.setState({ thingSearch });
    clearTimeout(this.searchDebounceTimeout);
    this.searchDebounceTimeout = setTimeout(() => this.loadThings(1), SEARCH_DEBOUNCE_MS);
  };

  public loadMoreThings = () => {
    if (!this.state.isLoadingThings && this.state.hasMoreThings) {
      this.loadThings(this.state.thingPage + 1);
    }
  };

  /**
   * Adds a registered Thing to the canvas. Its Thing Description is fetched unless it was already
   * loaded for the preview.
   */
  public addExistingThing = async (thingId: string, preloaded?: ExistingThingNodeData) => {
    if (this.state.nodes.some((n) => n.data.entityId === thingId) || this.state.addingThingIds.includes(thingId)) {
      return;
    }
    this.setState({ addingThingIds: [...this.state.addingThingIds, thingId] });

    try {
      const data = preloaded ?? toExistingThingData(await thingService.getThingById(thingId), thingId);
      this.addNodes([{ id: this.nextElementId('thing'), type: data.kind, position: this.nextNodePosition(), data }]);
    } catch (error) {
      this.showError(describeApiError(error, `Could not load the Thing "${thingId}".`), error);
    } finally {
      this.setState({ addingThingIds: this.state.addingThingIds.filter((id) => id !== thingId) });
    }
  };

  private async fetchExistingThingNode(thingId: string, position: XYPosition): Promise<TwinFlowNode> {
    const data = toExistingThingData(await thingService.getThingById(thingId), thingId);
    return { id: this.nextElementId('thing'), type: data.kind, position, data };
  }

  /** Opens the details of a registered Thing so it can be reviewed before adding it to the twin. */
  public previewThing = async (thingId: string) => {
    this.setState({ ...this.withoutAbandonedNode(undefined), thingPreview: { thingId, isLoading: true }, selectedNodeId: undefined });
    try {
      const data = toExistingThingData(await thingService.getThingById(thingId), thingId);
      // Ignore the response if the preview was closed or another Thing was opened meanwhile
      if (this.state.thingPreview?.thingId === thingId) {
        this.setState({ thingPreview: { thingId, isLoading: false, data } });
      }
    } catch (error) {
      if (this.state.thingPreview?.thingId === thingId) {
        this.setState({
          thingPreview: { thingId, isLoading: false, error: describeApiError(error, `Could not load the Thing "${thingId}".`) },
        });
      }
    }
  };

  public closeThingPreview = () => {
    this.setState({ thingPreview: undefined });
  };

  public addPreviewedThing = () => {
    const preview = this.state.thingPreview;
    if (preview?.data) {
      this.setState({ thingPreview: undefined });
      this.addExistingThing(preview.thingId, preview.data);
    }
  };

  private isLinkOnCanvas(href: string, nodes = this.state.nodes): boolean {
    const hrefKey = href.split('/').pop() ?? href;
    return nodes.some((n) => n.data.entityId === href || n.data.entityId === hrefKey);
  }

  /** Links of an existing Thing whose target is not on the canvas yet. */
  public getAddableLinks = (nodeId: string): WoTLink[] => {
    const node = this.state.nodes.find((n) => n.id === nodeId);
    if (node?.data.kind !== TwinNodeKind.EXISTING_THING) {
      return [];
    }
    return node.data.links.filter((link) => !this.isLinkOnCanvas(link.href));
  };

  /**
   * Adds the Things referenced by the links of an existing Thing around it. Links may point to
   * external resources that are not registered Things, so failures are reported, not thrown.
   */
  public addRelatedThings = async (nodeId: string, hrefs?: string[]) => {
    const source = this.state.nodes.find((n) => n.id === nodeId);
    if (!source) {
      return;
    }
    const targets = (hrefs ?? this.getAddableLinks(nodeId).map((l) => l.href)).filter((h) => !this.isLinkOnCanvas(h));
    if (targets.length === 0) {
      return;
    }

    const results = await Promise.allSettled(
      targets.map((href, index) =>
        this.fetchExistingThingNode(href, {
          x: source.position.x + 260 * Math.cos((2 * Math.PI * index) / targets.length),
          y: source.position.y + 220 * Math.sin((2 * Math.PI * index) / targets.length),
        })
      )
    );
    const loaded = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
    const unique = loaded.filter(
      (node, index) => !this.isLinkOnCanvas(node.data.entityId) && loaded.findIndex((n) => n.data.entityId === node.data.entityId) === index
    );
    const failed = results.length - loaded.length;

    if (unique.length > 0) {
      this.addNodes(unique);
    }
    if (failed > 0) {
      this.showError(
        `${failed} related link(s) could not be added. They may point to external resources or to Things that are not registered.`
      );
    }
  };

  /**
   * Keeps the link edges in sync with the WoT links of the Things on the canvas: links stored in
   * registered Things, links added to them in the form and links of new Things. Edges that still
   * match a link are kept as they are (disabled state, bend); edges whose link disappeared are
   * removed. Two links with the same `rel` in opposite directions are drawn as one bidirectional edge.
   */
  private syncLinkEdges(nodes: TwinFlowNode[], edges: TwinFlowEdge[]): TwinFlowEdge[] {
    const nodeIdByEntity = new Map<string, string>();
    for (const node of nodes) {
      const entityId = node.data.entityId.trim();
      if (node.data.kind === TwinNodeKind.ONTOLOGY_TEMPLATE || !entityId) {
        continue;
      }
      nodeIdByEntity.set(entityId, node.id);
      // Links may use the full URI or only its last segment
      nodeIdByEntity.set(entityId.split('/').pop() ?? entityId, node.id);
    }

    const result = edges.filter((e) => !e.data?.isAuto);
    const previousLinkEdges = new Map(
      edges.filter((e) => e.data?.isAuto).map((e) => [`${e.source}->${e.target}|${e.data?.predicate}`, e])
    );
    // A relationship drawn by hand with the same name already represents the link
    const drawn = new Set(result.map((e) => `${e.source}->${e.target}|${e.data?.predicate}`));
    const linkEdgeByKey = new Map<string, TwinFlowEdge>();

    for (const node of nodes) {
      const data = node.data;
      const links: Array<{ href: string; rel?: string; origin: LinkOrigin }> =
        data.kind === TwinNodeKind.EXISTING_THING
          ? [
              ...data.links.map((l) => ({ ...l, origin: LinkOrigin.SAVED })),
              ...data.pendingLinks.map((l) => ({ ...l, origin: LinkOrigin.PENDING })),
            ]
          : data.kind === TwinNodeKind.NEW_THING
            ? data.links.map((l) => ({ ...l, origin: LinkOrigin.NEW_THING }))
            : [];

      for (const link of links) {
        const href = link.href.trim();
        const targetId = nodeIdByEntity.get(href) ?? nodeIdByEntity.get(href.split('/').pop() ?? href);
        const predicate = link.rel?.trim() || 'related';
        const key = `${node.id}->${targetId}|${predicate}`;
        if (!href || !targetId || targetId === node.id || drawn.has(key) || linkEdgeByKey.has(key)) {
          continue;
        }
        const reverse = linkEdgeByKey.get(`${targetId}->${node.id}|${predicate}`);
        if (reverse?.data) {
          const merged = { ...reverse.data, isBidirectional: true };
          Object.assign(reverse, { data: merged, ...relationEdgeAppearance(merged) });
          linkEdgeByKey.set(key, reverse);
          continue;
        }
        const previous = previousLinkEdges.get(key);
        const data: TwinEdgeData = {
          predicate,
          relationType: relationTypeOfPredicate(predicate),
          isBidirectional: false,
          disabled: previous?.data?.disabled ?? false,
          isAuto: true,
          linkOrigin: link.origin,
        };
        const edge: TwinFlowEdge = {
          ...(previous ?? { id: this.nextElementId('link'), source: node.id, target: targetId }),
          data: { ...previous?.data, ...data },
          ...relationEdgeAppearance(data),
        };
        linkEdgeByKey.set(key, edge);
        result.push(edge);
      }
    }
    return result;
  }

  /** WoT link written in `source` for a relationship towards `target`. */
  private linkBetween(sourceNodeId: string, targetNodeId: string, rel: string): WoTLink | undefined {
    const target = this.state.nodes.find((n) => n.id === targetNodeId);
    const href = target?.data.entityId.trim();
    return href && this.state.nodes.some((n) => n.id === sourceNodeId) ? { href, rel } : undefined;
  }

  /** Applies `update` to the links of the source Thing and, for bidirectional links, of the target. */
  private updateLinks(
    nodes: TwinFlowNode[],
    source: string,
    target: string,
    rel: string,
    isBidirectional: boolean,
    update: (data: TwinNodeData, link: WoTLink) => TwinNodeData
  ): TwinFlowNode[] {
    const forward = this.linkBetween(source, target, rel);
    const backward = isBidirectional ? this.linkBetween(target, source, rel) : undefined;
    return nodes.map((n) => {
      if (n.id === source && forward) {
        return { ...n, data: update(n.data, forward) };
      }
      if (n.id === target && backward) {
        return { ...n, data: update(n.data, backward) };
      }
      return n;
    });
  }

  /** Whether a relationship between both nodes can be stored as a WoT link (scratch mode, Things only). */
  public canRelateAsLink = (source: string, target: string): boolean => {
    const sourceNode = this.state.nodes.find((n) => n.id === source);
    const targetNode = this.state.nodes.find((n) => n.id === target);
    return (
      this.state.mode === TwinFormMode.SCRATCH &&
      !!sourceNode &&
      !!targetNode &&
      canHoldLinks(sourceNode.data) &&
      canHoldLinks(targetNode.data)
    );
  };

  /** Removes a link added in the form (its edge disappears with it). */
  public removeLink = (nodeId: string, link: WoTLink) => {
    this.updateNodeData(nodeId, (data) => removeLinkFromThing(data, link));
  };

  /** Registered Things that will be updated with new links when the twin is created. */
  public getPendingThingLinkUpdates = (): PendingThingLinkUpdate[] => getPendingThingLinkUpdates(this.state.nodes);

  /** Adds a Thing that will be created together with the twin, and opens it in the inspector. */
  public addNewThing = (position?: XYPosition) => {
    this.addNodes(
      [
        {
          id: this.nextElementId('new-thing'),
          type: TwinNodeKind.NEW_THING,
          position: position ?? this.nextNodePosition(),
          data: {
            kind: TwinNodeKind.NEW_THING,
            entityId: '',
            label: '',
            description: '',
            properties: [],
            actions: [],
            events: [],
            links: [],
          },
        },
      ],
      { select: true }
    );
  };

  public openThingImport = (nodeId: string) => {
    this.setState({ thingImport: { nodeId, text: '' } });
  };

  public updateThingImport = (text: string) => {
    if (this.state.thingImport) {
      this.setState({ thingImport: { ...this.state.thingImport, text, error: undefined } });
    }
  };

  public cancelThingImport = () => {
    this.setState({ thingImport: undefined });
  };

  /**
   * Replaces the definition of a new Thing with a pasted Thing Description. It is not registered
   * until the twin is created, so it can still be reviewed and edited in the inspector.
   */
  public confirmThingImport = () => {
    const draft = this.state.thingImport;
    const target = this.state.nodes.find((n) => n.id === draft?.nodeId);
    if (!draft || target?.data.kind !== TwinNodeKind.NEW_THING) {
      return;
    }
    try {
      const data = thingDescriptionToDraft(draft.text);
      // A TD without id keeps the ID already given to the Thing
      const entityId = data.entityId || target.data.entityId;
      if (entityId && this.state.nodes.some((n) => n.id !== target.id && n.data.entityId.trim() === entityId)) {
        throw new Error(`The twin already contains another node with the ID "${entityId}".`);
      }
      this.updateNodeData(target.id, () => ({ ...data, entityId }));
      this.setState({ thingImport: undefined });
    } catch (error) {
      this.setState({ thingImport: { ...draft, error: (error as Error).message } });
    }
  };

  /** Adds a contextual (non-Thing) node, and opens it in the inspector. */
  public addContextNode = (position?: XYPosition) => {
    this.addNodes(
      [
        {
          id: this.nextElementId('context'),
          type: TwinNodeKind.CONTEXT,
          position: position ?? this.nextNodePosition(),
          data: { kind: TwinNodeKind.CONTEXT, entityId: '', label: '', contextType: '', properties: [] },
        },
      ],
      { select: true }
    );
  };

  // ---------------------------------------------------------------------------
  // Ontology mode
  // ---------------------------------------------------------------------------

  /** Selects the ontology to instantiate. Clears the current canvas. */
  public selectOntology = (ontologyId?: string) => {
    this.ontologyAbortController?.abort();
    this.ontologyGraph = undefined;
    this.initialTemplates = [];
    this.setState({
      ontologyId,
      nodes: [],
      edges: [],
      selectedNodeId: undefined,
      ontologyTemplates: [],
      templateEdges: [],
      templateSearch: '',
      isLoadingOntology: !!ontologyId,
    });
    if (ontologyId) {
      this.loadOntology(ontologyId);
    }
  };

  private async loadOntology(ontologyId: string) {
    const abortController = new AbortController();
    this.ontologyAbortController = abortController;

    try {
      const jsonLd = await ontologyService.getOntologyByIdJsonLd(ontologyId, abortController.signal);
      const parsed = await parseJsonLdGraph(jsonLd);
      if (abortController.signal.aborted) {
        return;
      }

      const toTemplate = (node: Node): TwinFlowNode => ({
        id: node.id,
        type: TwinNodeKind.ONTOLOGY_TEMPLATE,
        position: node.position,
        connectable: false,
        deletable: false,
        data: {
          kind: TwinNodeKind.ONTOLOGY_TEMPLATE,
          entityId: node.id,
          label: node.data.label,
          typeId: toOntologyTypeId(ontologyId, node.id),
          types: node.data.types ?? [],
          color: node.data.color,
          properties: node.data.properties ?? {},
        },
      });
      // Blank nodes have no stable identifier, so they cannot be referenced as a type
      const isNamed = (id?: string) => !!id && !id.startsWith('_:');

      const nodesById = new Map<string, TwinFlowNode>(
        parsed.allNodes.filter((n) => isNamed(n.id)).map((n) => [n.id, toTemplate(n)])
      );
      this.ontologyGraph = { nodesById, edges: parsed.allEdges.filter((e) => nodesById.has(e.source) && nodesById.has(e.target)) };

      // The parser already chose (and laid out) a readable starting subset of the ontology
      const initialTemplates = parsed.initialNodes.filter((n) => nodesById.has(n.id)).map(toTemplate);
      this.initialTemplates = initialTemplates;

      this.setState({
        isLoadingOntology: false,
        nodes: initialTemplates,
        templateEdges: this.templateEdgesFor(initialTemplates),
        ontologyTemplates: [...nodesById.values()]
          .map((n) => {
            const data = n.data as Extract<TwinNodeData, { kind: TwinNodeKind.ONTOLOGY_TEMPLATE }>;
            return { nodeId: n.id, label: data.label, typeId: data.typeId, types: data.types, color: data.color };
          })
          .sort((a, b) => a.label.localeCompare(b.label)),
      });
    } catch (error) {
      if (isAbortError(error) || abortController.signal.aborted) {
        return;
      }
      this.setState({ isLoadingOntology: false });
      this.showError(describeApiError(error, `Could not load the ontology "${ontologyId}".`), error);
    }
  }

  private templateEdgesFor(nodes: TwinFlowNode[]): Edge[] {
    const drawn = new Set(nodes.filter((n) => n.data.kind === TwinNodeKind.ONTOLOGY_TEMPLATE).map((n) => n.id));
    const previousBends = new Map(this.state.templateEdges.map((e) => [e.id, e.data?.bend]));
    return (this.ontologyGraph?.edges ?? [])
      .filter((e) => drawn.has(e.source) && drawn.has(e.target))
      .map((e) => ({
        ...e,
        selectable: false,
        deletable: false,
        data: { ...e.data, isTemplate: true, bend: previousBends.get(e.id) },
        style: { stroke: config.theme2.colors.text.secondary, strokeDasharray: '6,4', opacity: 0.8 },
        markerEnd: { type: MarkerType.ArrowClosed, color: config.theme2.colors.text.secondary, width: 18, height: 18 },
      }));
  }

  public toggleOntologyLayer = () => {
    this.setState({ showOntologyLayer: !this.state.showOntologyLayer });
  };

  public onTemplateSearchChange = (templateSearch: string) => {
    this.setState({ templateSearch });
  };

  /** Draws an ontology node on the canvas (to the right of the drawn ones) if it is not there yet. */
  private ensureTemplateOnCanvas(templateNodeId: string): TwinFlowNode | undefined {
    const drawn = this.state.nodes.find((n) => n.id === templateNodeId);
    if (drawn) {
      return drawn;
    }
    const template = this.ontologyGraph?.nodesById.get(templateNodeId);
    if (!template) {
      return undefined;
    }
    const placed = { ...template, position: this.nextNodePosition() };
    const nodes = [...this.state.nodes, placed];
    this.setState({ nodes, templateEdges: this.templateEdgesFor(nodes) });
    return placed;
  }

  /** Shows an ontology node on the canvas and selects it, so its details can be inspected. */
  public focusTemplate = (templateNodeId: string) => {
    if (this.ensureTemplateOnCanvas(templateNodeId)) {
      this.setState({ selectedNodeId: templateNodeId, showOntologyLayer: true });
    }
  };

  /** Removes an ontology node from the canvas (only possible while it has no instances). */
  public hideTemplate = (templateNodeId: string) => {
    if (this.hasInstances(templateNodeId)) {
      return;
    }
    const nodes = this.state.nodes.filter((n) => n.id !== templateNodeId);
    this.setState({
      nodes,
      templateEdges: this.templateEdgesFor(nodes),
      selectedNodeId: this.state.selectedNodeId === templateNodeId ? undefined : this.state.selectedNodeId,
    });
  };

  public hasInstances = (templateNodeId: string): boolean =>
    this.state.nodes.some((n) => n.data.kind === TwinNodeKind.ONTOLOGY_INSTANCE && n.data.templateNodeId === templateNodeId);

  /** Relationships the ontology defines from the given ontology node, for the inspector. */
  public getTemplateRelations = (templateNodeId: string): Array<{ predicate: string; targetLabel: string }> =>
    (this.ontologyGraph?.edges ?? [])
      .filter((e) => e.source === templateNodeId)
      .map((e) => ({
        predicate: String(e.label ?? ''),
        targetLabel: this.ontologyGraph?.nodesById.get(e.target)?.data.label ?? labelFromId(e.target),
      }));

  /** Predicates the ontology allows from instances of one node to instances of another. */
  private getOntologyRelationOptions(sourceTemplateId: string, targetTemplateId: string): OntologyRelationOption[] {
    const ontologyId = this.state.ontologyId ?? '';
    const names = new Set(
      (this.ontologyGraph?.edges ?? [])
        .filter((e) => e.source === sourceTemplateId && e.target === targetTemplateId)
        .map((e) => String(e.label ?? ''))
        .filter(Boolean)
    );
    return [...names].sort().map((name) => ({ name, predicate: toOntologyPredicate(ontologyId, name) }));
  }

  public openInstanceDraft = (templateNodeId: string) => {
    const template = this.ontologyGraph?.nodesById.get(templateNodeId);
    if (!template || !this.state.ontologyId) {
      return;
    }
    this.setState({
      instanceDraft: {
        templateNodeId,
        entityId: '',
        label: '',
      },
    });
  };

  public updateInstanceDraft = (patch: Partial<InstanceDraft>) => {
    if (this.state.instanceDraft) {
      this.setState({ instanceDraft: { ...this.state.instanceDraft, ...patch } });
    }
  };

  public cancelInstanceDraft = () => {
    this.setState({ instanceDraft: undefined });
  };

  /** Creates the instance in view (drawing its ontology node first if needed). */
  public confirmInstanceDraft = () => {
    const draft = this.state.instanceDraft;
    const entityId = draft?.entityId.trim();
    if (!draft || !entityId) {
      return;
    }
    const template = this.ensureTemplateOnCanvas(draft.templateNodeId);
    if (!template || template.data.kind !== TwinNodeKind.ONTOLOGY_TEMPLATE) {
      return;
    }

    this.addNodes(
      [
        {
          id: this.nextElementId('instance'),
          type: TwinNodeKind.ONTOLOGY_INSTANCE,
          position: this.nextNodePosition(),
          data: {
            kind: TwinNodeKind.ONTOLOGY_INSTANCE,
            entityId,
            label: draft.label.trim(),
            templateNodeId: draft.templateNodeId,
            templateLabel: template.data.label,
            typeId: template.data.typeId,
            color: template.data.color,
            properties: template.data.properties,
          },
        },
      ],
      { select: true }
    );
    this.setState({ instanceDraft: undefined });
  };

  // ---------------------------------------------------------------------------
  // Canvas: nodes
  // ---------------------------------------------------------------------------

  public onNodesChange = (changes: NodeChange[]) => {
    this.setState({ nodes: applyNodeChanges(changes, this.state.nodes) as TwinFlowNode[] });
  };

  public selectNode = (selectedNodeId?: string) => {
    // Both use the sidebar: inspecting a node closes the preview of a registered Thing
    if (selectedNodeId !== this.state.selectedNodeId || (selectedNodeId && this.state.thingPreview)) {
      this.setState({
        ...this.withoutAbandonedNode(selectedNodeId),
        selectedNodeId,
        thingPreview: selectedNodeId ? undefined : this.state.thingPreview,
      });
    }
  };

  /** Applies an immutable update to the data of one node (used by the inspector). */
  public updateNodeData = (nodeId: string, update: (data: TwinNodeData) => TwinNodeData) => {
    const previousId = this.state.nodes.find((n) => n.id === nodeId)?.data.entityId.trim();
    let nodes = this.state.nodes.map((n) => (n.id === nodeId ? { ...n, data: update(n.data) } : n));
    const nextId = nodes.find((n) => n.id === nodeId)?.data.entityId.trim();
    // Links added in the form point to the node by its ID, so they follow the change
    if (previousId && nextId && previousId !== nextId) {
      nodes = nodes.map((n) => (n.id === nodeId ? n : { ...n, data: retargetLinks(n.data, previousId, nextId) }));
    }
    // Editing links or IDs can create or break the link edges between Things
    this.setState({ nodes, edges: this.syncLinkEdges(nodes, this.state.edges) });
  };

  /** Nodes of the twin that type the given node (written as its `@type`). */
  public getTypeNodes = (nodeId: string): TwinFlowNode[] => {
    const typeNodeIds = this.state.nodes.find((n) => n.id === nodeId)?.data.typeNodeIds ?? [];
    return typeNodeIds.flatMap((id) => this.state.nodes.filter((n) => n.id === id));
  };

  /** Adds or removes `typeNodeId` as a type of `nodeId`. */
  public toggleNodeType = (nodeId: string, typeNodeId: string) => {
    if (nodeId === typeNodeId) {
      return;
    }
    this.updateNodeData(nodeId, (data) => {
      const current = data.typeNodeIds ?? [];
      const typeNodeIds = current.includes(typeNodeId) ? current.filter((id) => id !== typeNodeId) : [...current, typeNodeId];
      return { ...data, typeNodeIds };
    });
  };

  /** Nodes that can be used as types of the given node (scratch mode: any other node of the twin). */
  public getTypeCandidates = (nodeId: string): TwinFlowNode[] =>
    this.state.nodes.filter((n) => n.id !== nodeId && n.data.kind !== TwinNodeKind.ONTOLOGY_TEMPLATE);

  /** Removes a node and its relationships. Ontology nodes are hidden instead (see `hideTemplate`). */
  public removeNode = (nodeId: string) => {
    const node = this.state.nodes.find((n) => n.id === nodeId);
    if (!node) {
      return;
    }
    if (node.data.kind === TwinNodeKind.ONTOLOGY_TEMPLATE) {
      this.hideTemplate(nodeId);
      return;
    }
    this.setState({
      // A removed node can no longer be the type of another node nor the target of new links
      nodes: this.state.nodes
        .filter((n) => n.id !== nodeId)
        .map((n) => (n.data.typeNodeIds?.includes(nodeId) ? { ...n, data: { ...n.data, typeNodeIds: n.data.typeNodeIds.filter((id) => id !== nodeId) } } : n))
        .map((n) => {
          const data = dropLinksTo(n.data, node.data.entityId.trim());
          return data === n.data ? n : { ...n, data };
        }),
      edges: this.state.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
      selectedNodeId: this.state.selectedNodeId === nodeId ? undefined : this.state.selectedNodeId,
    });
  };

  // ---------------------------------------------------------------------------
  // Canvas: relationships
  // ---------------------------------------------------------------------------

  public onEdgesChange = (changes: EdgeChange[]) => {
    // Template edges are display-only and never part of `edges`, so they cannot be removed here
    this.setState({ edges: applyEdgeChanges(changes, this.state.edges) as TwinFlowEdge[] });
  };

  public onConnectStart = (_event: unknown, params: { nodeId: string | null }) => {
    this.connectionStartNodeId = params.nodeId;
    this.connectionHandled = false;
  };

  /**
   * Completes a connection dropped anywhere on a node. React Flow only reports drops on a handle it
   * has measured, so when it did not recognize one, the node under the pointer is used as target.
   */
  public onConnectEnd = (event: MouseEvent | TouchEvent) => {
    const source = this.connectionStartNodeId;
    const handled = this.connectionHandled;
    this.connectionStartNodeId = null;
    this.connectionHandled = false;
    if (handled || !source) {
      return;
    }
    const point = 'changedTouches' in event ? event.changedTouches[0] : event;
    if (!point) {
      return;
    }
    const nodeElement = document.elementFromPoint(point.clientX, point.clientY)?.closest('.react-flow__node');
    const target = nodeElement?.getAttribute('data-id');
    if (target && target !== source && this.state.nodes.some((n) => n.id === target)) {
      this.openConnection(source, target);
    }
  };

  /** Opens the relationship modal for a connection drawn on the canvas. */
  public onConnect = (connection: Connection) => {
    this.connectionHandled = true;
    let { source, target } = connection;
    if (!source || !target) {
      return;
    }
    // When the drag starts on a target handle React Flow reports the connection reversed
    if (this.connectionStartNodeId && this.connectionStartNodeId === target) {
      [source, target] = [target, source];
    }
    this.openConnection(source, target);
  };

  /** Opens the relationship modal between two nodes, with the predicates allowed in the current mode. */
  private openConnection(source: string, target: string) {
    if (source === target) {
      this.showError('A node cannot be related to itself.');
      return;
    }

    const sourceNode = this.state.nodes.find((n) => n.id === source);
    const targetNode = this.state.nodes.find((n) => n.id === target);
    if (!sourceNode || !targetNode) {
      return;
    }

    if (this.state.mode === TwinFormMode.ONTOLOGY) {
      if (sourceNode.data.kind !== TwinNodeKind.ONTOLOGY_INSTANCE || targetNode.data.kind !== TwinNodeKind.ONTOLOGY_INSTANCE) {
        return;
      }
      const ontologyOptions = this.getOntologyRelationOptions(sourceNode.data.templateNodeId, targetNode.data.templateNodeId);
      this.setState({
        relationDraft: {
          source,
          target,
          relationType: RelationType.ASSOCIATIVE,
          predicate: ontologyOptions[0]?.predicate ?? '',
          isBidirectional: false,
          isLink: false,
          ontologyOptions,
        },
      });
      return;
    }

    this.setState({
      relationDraft: { source, target, relationType: RelationType.ASSOCIATIVE, predicate: '', isBidirectional: false, isLink: false },
    });
  }

  /** Nodes a relationship from `sourceId` can point to (ontology mode: only instances). */
  public getRelationTargetCandidates = (sourceId: string): TwinFlowNode[] =>
    this.state.nodes.filter(
      (n) =>
        n.id !== sourceId &&
        (this.state.mode === TwinFormMode.ONTOLOGY
          ? n.data.kind === TwinNodeKind.ONTOLOGY_INSTANCE
          : n.data.kind !== TwinNodeKind.ONTOLOGY_TEMPLATE)
    );

  /**
   * Opens the relationship modal from a node, with the target chosen from a list. Alternative to
   * dragging between nodes that also works on touch screens.
   */
  public openRelationFrom = (sourceId: string) => {
    const source = this.state.nodes.find((n) => n.id === sourceId);
    if (!source || source.data.kind === TwinNodeKind.ONTOLOGY_TEMPLATE) {
      return;
    }
    this.setState({
      relationDraft: {
        source: sourceId,
        target: '',
        canChooseTarget: true,
        relationType: RelationType.ASSOCIATIVE,
        predicate: '',
        isBidirectional: false,
        isLink: false,
        ontologyOptions: this.state.mode === TwinFormMode.ONTOLOGY ? [] : undefined,
      },
    });
  };

  /** Sets the target picked in the relationship modal; in ontology mode it decides the allowed predicates. */
  public setRelationTarget = (target: string) => {
    const draft = this.state.relationDraft;
    if (!draft) {
      return;
    }
    const sourceNode = this.state.nodes.find((n) => n.id === draft.source);
    const targetNode = this.state.nodes.find((n) => n.id === target);
    if (sourceNode?.data.kind === TwinNodeKind.ONTOLOGY_INSTANCE && targetNode?.data.kind === TwinNodeKind.ONTOLOGY_INSTANCE) {
      const ontologyOptions = this.getOntologyRelationOptions(sourceNode.data.templateNodeId, targetNode.data.templateNodeId);
      this.setState({ relationDraft: { ...draft, target, ontologyOptions, predicate: ontologyOptions[0]?.predicate ?? '' } });
      return;
    }
    // A link is only possible between Things
    this.setState({ relationDraft: { ...draft, target, isLink: draft.isLink && this.canRelateAsLink(draft.source, target) } });
  };

  /** Links already stored in a registered Thing cannot be changed from the form. */
  public isEditableEdge = (edge: TwinFlowEdge): boolean => !edge.data?.isAuto || edge.data.linkOrigin !== LinkOrigin.SAVED;

  public openEditRelation = (edgeId: string) => {
    const edge = this.state.edges.find((e) => e.id === edgeId);
    if (!edge?.data || !this.isEditableEdge(edge)) {
      return;
    }
    const sourceNode = this.state.nodes.find((n) => n.id === edge.source);
    const targetNode = this.state.nodes.find((n) => n.id === edge.target);
    const ontologyOptions =
      sourceNode?.data.kind === TwinNodeKind.ONTOLOGY_INSTANCE && targetNode?.data.kind === TwinNodeKind.ONTOLOGY_INSTANCE
        ? this.getOntologyRelationOptions(sourceNode.data.templateNodeId, targetNode.data.templateNodeId)
        : undefined;

    this.setState({
      relationDraft: {
        source: edge.source,
        target: edge.target,
        editingEdgeId: edgeId,
        relationType: edge.data.relationType,
        predicate: edge.data.predicate,
        isBidirectional: edge.data.isBidirectional,
        isLink: edge.data.isAuto,
        ontologyOptions,
      },
    });
  };

  public updateRelationDraft = (patch: Partial<RelationDraft>) => {
    const draft = this.state.relationDraft;
    if (!draft) {
      return;
    }
    const next = { ...draft, ...patch };

    // Aggregation and composition use fixed predicates and are always unidirectional
    if (patch.relationType && patch.relationType !== draft.relationType) {
      if (patch.relationType === RelationType.ASSOCIATIVE) {
        next.predicate = '';
      } else {
        next.predicate = STRUCTURAL_RELATION_PREDICATES[patch.relationType];
        next.isBidirectional = false;
      }
    }
    this.setState({ relationDraft: next });
  };

  public cancelRelationDraft = () => {
    this.setState({ relationDraft: undefined });
  };

  /**
   * Creates or updates the relationship of the modal. A link is written into the Things (the edge is
   * then derived from it); a plain relationship is an edge of the twin only. Editing can turn one
   * into the other, so the previous form is removed first.
   */
  public confirmRelationDraft = () => {
    const draft = this.state.relationDraft;
    const predicate = draft?.predicate.trim();
    if (!draft || !predicate || !draft.target) {
      return;
    }
    const editedEdge = this.state.edges.find((e) => e.id === draft.editingEdgeId);
    const isLink = draft.isLink && this.canRelateAsLink(draft.source, draft.target);
    let nodes = this.state.nodes;
    let edges = this.state.edges;

    if (editedEdge?.data?.isAuto) {
      nodes = this.updateLinks(nodes, editedEdge.source, editedEdge.target, editedEdge.data.predicate, editedEdge.data.isBidirectional, removeLinkFromThing);
    } else if (editedEdge && isLink) {
      edges = edges.filter((e) => e.id !== editedEdge.id);
    }

    if (isLink) {
      nodes = this.updateLinks(nodes, draft.source, draft.target, predicate, draft.isBidirectional, addLinkToThing);
      this.setState({ nodes, edges: this.syncLinkEdges(nodes, edges), relationDraft: undefined });
      return;
    }

    const data: TwinEdgeData = {
      predicate,
      relationType: draft.relationType,
      isBidirectional: draft.isBidirectional,
      disabled: false,
      isAuto: false,
    };
    if (editedEdge && !editedEdge.data?.isAuto) {
      edges = edges.map((e) => (e.id === editedEdge.id ? { ...e, ...relationEdgeAppearance(data), data: { ...e.data, ...data } } : e));
    } else {
      edges = [...edges, { id: this.nextElementId('relation'), source: draft.source, target: draft.target, data, ...relationEdgeAppearance(data) }];
    }
    this.setState({ nodes, edges: this.syncLinkEdges(nodes, edges), relationDraft: undefined });
  };

  public reverseEdge = (edgeId: string) => {
    this.setState({
      edges: this.state.edges.map((e) =>
        e.id === edgeId
          ? { ...e, source: e.target, target: e.source, sourceHandle: e.targetHandle, targetHandle: e.sourceHandle }
          : e
      ),
    });
  };

  /** Disabled relationships stay visible but are excluded from the JSON-LD. */
  public toggleEdgeDisabled = (edgeId: string) => {
    this.setState({
      edges: this.state.edges.map((e) => {
        if (e.id !== edgeId || !e.data) {
          return e;
        }
        const data = { ...e.data, disabled: !e.data.disabled };
        return { ...e, ...relationEdgeAppearance(data), data };
      }),
    });
  };

  /** Deletes a relationship; for a link added in the form, the link is removed from the Things. */
  public deleteEdge = (edgeId: string) => {
    const edge = this.state.edges.find((e) => e.id === edgeId);
    if (!edge || !this.isEditableEdge(edge)) {
      return;
    }
    if (edge.data?.isAuto) {
      const nodes = this.updateLinks(this.state.nodes, edge.source, edge.target, edge.data.predicate, edge.data.isBidirectional, removeLinkFromThing);
      this.setState({ nodes, edges: this.syncLinkEdges(nodes, this.state.edges) });
      return;
    }
    this.setState({ edges: this.state.edges.filter((e) => e.id !== edgeId) });
  };

  /** Stores the curvature the user gave to an edge by dragging it (null restores the automatic one). */
  public setEdgeBend = (edgeId: string, bend: Bend | null) => {
    const { edges, templateEdges, derivedEdgeBends } = this.state;
    const isStored = (e: Edge) => e.id === edgeId;
    if (!edges.some(isStored) && !templateEdges.some(isStored)) {
      const { [edgeId]: _previous, ...others } = derivedEdgeBends;
      this.setState({ derivedEdgeBends: bend ? { ...others, [edgeId]: bend } : others });
      return;
    }
    const withBend = <T extends Edge>(e: T): T => (e.id === edgeId ? { ...e, data: { ...e.data, bend: bend ?? undefined } } : e);
    this.setState({ edges: edges.map(withBend), templateEdges: templateEdges.map(withBend) });
  };

  /**
   * Arranges the nodes on the canvas automatically, with the same layout as the twin and ontology
   * graph views. Types, "instance of" links and the ontology layer are laid out too when they are
   * drawn, so the result matches what the user sees.
   */
  public relayout = async () => {
    const { nodes, edges, templateEdges, showOntologyLayer, isRelayouting } = this.state;
    if (isRelayouting || nodes.length === 0) {
      return;
    }
    const drawnNodes = nodes.filter((n) => showOntologyLayer || n.data.kind !== TwinNodeKind.ONTOLOGY_TEMPLATE);
    const drawnIds = new Set(drawnNodes.map((n) => n.id));
    const layoutEdges: Edge[] = [
      ...edges,
      ...(showOntologyLayer ? templateEdges : []),
      ...drawnNodes.flatMap((n) => [
        ...(n.data.typeNodeIds ?? []).map((target) => ({ id: `type-of-${n.id}-${target}`, source: n.id, target })),
        ...(n.data.kind === TwinNodeKind.ONTOLOGY_INSTANCE
          ? [{ id: `instance-of-${n.id}`, source: n.id, target: n.data.templateNodeId }]
          : []),
      ]),
    ].filter((e) => drawnIds.has(e.source) && drawnIds.has(e.target));

    this.setState({ isRelayouting: true });
    try {
      const laid = await applyElkLayout(drawnNodes, layoutEdges);
      this.setState({
        edges: this.state.edges.map(withoutBend),
        templateEdges: this.state.templateEdges.map(withoutBend),
        derivedEdgeBends: {},
      });
      await animateNodePositions(
        () => this.state.nodes,
        (nodes) => this.setState({ nodes }),
        new Map(laid.map((n) => [n.id, n.position]))
      );
    } catch (error) {
      this.showError(describeApiError(error, 'The nodes could not be arranged automatically.'));
    } finally {
      this.setState({ isRelayouting: false });
    }
  };

  // ---------------------------------------------------------------------------
  // Save
  // ---------------------------------------------------------------------------

  /**
   * Scratch mode: creates the new Things first (the Twins service requires their Thing Descriptions)
   * and then the twin; if the twin cannot be created, the new Things are deleted again.
   * Ontology mode: a single instantiation request creates the twin and all its instances.
   */
  public saveTwin = async () => {
    const problems = this.getDraftProblems();
    if (problems.length > 0) {
      this.showError(problems.join(' '));
      return;
    }
    const { mode, nodes, ontologyId } = this.state;
    const twinId = this.state.twinId.trim();
    const graph = this.buildJsonLd();
    this.setState({ isSaving: true });

    try {
      let failedLinkUpdates: string[] = [];
      if (mode === TwinFormMode.ONTOLOGY && ontologyId) {
        await ontologyService.instantiateTwin(ontologyId, twinId, graph);
      } else {
        await this.createThingsAndTwin(twinId, graph, nodes);
        failedLinkUpdates = await this.addPendingLinksToThings(nodes);
      }
      this.appEvents.publish({ type: AppEvents.alertSuccess.name, payload: [`Twin "${twinId}" created.`] });
      if (failedLinkUpdates.length > 0) {
        this.appEvents.publish({
          type: AppEvents.alertWarning.name,
          payload: ['Some links could not be added to their Things', failedLinkUpdates.join(' ')],
        });
      }
      this.resetForm();
      locationService.push(prefixRoute(`${ROUTES.Twins}/${encodeURIComponent(twinId)}`));
    } catch (error) {
      this.setState({ isSaving: false });
      this.showError(describeApiError(error, 'The twin could not be created.'), error);
    }
  };

  /**
   * Adds the links created in the form to the registered Things. Runs after the twin is created, so
   * shared Things are only modified once the twin exists; a failure here does not undo the twin and
   * is reported per Thing instead.
   */
  private async addPendingLinksToThings(nodes: TwinFlowNode[]): Promise<string[]> {
    const updates = getPendingThingLinkUpdates(nodes);
    const results = await Promise.allSettled(updates.map((update) => thingService.addThingLinks(update.thingId, update.links)));
    return updates.flatMap((update, index) => {
      const result = results[index];
      return result.status === 'rejected' ? [`${update.thingId}: ${describeApiError(result.reason, 'request failed')}.`] : [];
    });
  }

  private async createThingsAndTwin(twinId: string, graph: JsonLdGraph, nodes: TwinFlowNode[]) {
    const createdThingIds: string[] = [];
    try {
      for (const node of nodes) {
        if (node.data.kind === TwinNodeKind.NEW_THING) {
          await thingService.postThing(buildThingDescription(node.data));
          createdThingIds.push(node.data.entityId.trim());
        }
      }
      await twinsService.postTwin(twinId, graph);
    } catch (error) {
      const rollback = await Promise.allSettled(createdThingIds.map((id) => thingService.deleteThing(id)));
      const orphaned = createdThingIds.filter((_, index) => rollback[index].status === 'rejected');
      if (orphaned.length > 0) {
        throw new Error(
          `${describeApiError(error, 'The twin could not be created.')} The following new Things could not be removed: ${orphaned.join(', ')}.`
        );
      }
      throw error;
    }
  }
}
