import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ControlButton, Edge, MarkerType, Node, useReactFlow, useStore } from 'reactflow';
import { Button, Icon, IconButton, LinkButton, RadioButtonGroup, RefreshPicker, useStyles2, useTheme2 } from '@grafana/ui';
import { SceneComponentProps } from '@grafana/scenes';
import { locationUtil } from '@grafana/data';
import { CanvasHint } from 'components/EmptyState/CanvasHint';
import { EmptyStateIcon } from 'components/EmptyState/EmptyStateIcon';
import { GraphCanvas } from 'components/Graph/core/GraphCanvas';
import { EdgeBendContext } from 'components/Graph/core/EdgeBendContext';
import { toDisplayEdges } from 'components/Graph/core/edges/edgeRouting';
import { getKnowledgeGraphStyles } from 'components/Graph/knowledgeGraph/knowledgeGraph.styles';
import { RelationGroup, RelationGroups } from 'components/Graph/knowledgeGraph/RelationGroups';
import { ExplorerActionsContext } from 'components/Graph/knowledgeGraph/ExplorerActionsContext';
import { collapsibleNodes, hiddenByPredicate } from 'components/Graph/knowledgeGraph/graphExploration';
import { ItemTwin, twinsService } from 'services/twinsService';
import { ItemOntology, ontologyService } from 'services/ontologyService';
import { thingService } from 'services/thingService';
import { connectionService } from 'services/connectionService';
import { WoTThing } from 'types/wot.types';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from '../../app-constants';
import type { OverviewScene } from './OverviewScene';
import { CatalogList, CatalogPageParams } from './CatalogList';
import { KIND_APPEARANCE, OverviewNodeActionsContext, overviewNodeTypes, TwinBoxControlsData } from './OverviewNode';
import { OverviewNodeData, ontologyNodeId } from './overviewGraph';
import { computeViewHighlight, OverviewViewNode, sameEntityEdges, TWIN_BOX, TWIN_BOX_CONTROLS } from './overviewView';
import { getOverviewStyles } from './overview.styles';
import { AUTO_REFRESH_INTERVALS } from 'pages/machineLearning/models/list/MachineLearningListScene';

/** Public OpenTwins documentation, opened from the empty-state "learn more" hint. */
const OPENTWINS_DOCS_URL = 'https://ertis-research.github.io/opentwins/';

/**
 * Kinds the Things list can be narrowed to. Connections are just Things, and other resource Things
 * (ML or simulation models...) are expected: each is one more entry here.
 */
interface ThingKindFilter {
  key: string;
  label: string;
  fetch: (params: CatalogPageParams, signal: AbortSignal) => Promise<{ items: WoTThing[] }>;
}

const THING_KIND_FILTERS: ThingKindFilter[] = [
  { key: 'all', label: 'All', fetch: (params, signal) => thingService.getThings({ ...params, showConnections: true }, signal) },
  { key: 'things', label: 'Things', fetch: (params, signal) => thingService.getThings(params, signal) },
  { key: 'connections', label: 'Connections', fetch: (params, signal) => connectionService.getConnections(params, signal) },
];

/**
 * Layers, bottom to top: twin boxes, edges, cards, and the buttons and resize borders of the boxes.
 * By default edges lie under every node, so the relations inside a box could not be grabbed (the
 * click selected the box); but above the boxes they took the clicks of the box buttons and borders,
 * which therefore live in a layer of their own (`TwinBoxControlsNode`). Children never go below their
 * box (React Flow keeps the highest z of the chain), so nested boxes stay under the edges too.
 */
const BOX_Z_INDEX = 0;
const EDGE_Z_INDEX = 1;
const CARD_Z_INDEX = 2;
const BOX_CONTROLS_Z_INDEX = 3;

/**
 * Controls layer of a twin box: a child node at its top-left corner and of its size. It follows the
 * size of the box, also while the user is resizing it.
 */
function twinBoxControls(box: OverviewViewNode, showHide: boolean): Node<TwinBoxControlsData> {
  const width = Number(box.style?.width ?? box.width ?? 0) || undefined;
  const height = Number(box.style?.height ?? box.height ?? 0) || undefined;
  return {
    id: `${box.id}${BOX_CONTROLS_SUFFIX}`,
    type: TWIN_BOX_CONTROLS,
    parentId: box.id,
    position: { x: 0, y: 0 },
    zIndex: BOX_CONTROLS_Z_INDEX,
    draggable: false,
    selectable: false,
    focusable: false,
    // Its measures never go back to the scene (it only exists here), and React Flow hides a node it
    // does not know the size of: the size of the box is given up front
    width,
    height,
    // Only its buttons and borders take the pointer: the rest goes through to the box and the edges
    style: { width, height, pointerEvents: 'none' },
    data: { boxId: box.id, box: box.data, showHide },
  };
}

const BOX_CONTROLS_SUFFIX = '::controls';
/** The box whose controls layer a node is, if it is one: events on it stand for the box. */
const boxOfControls = (node: Node) => (node.type === TWIN_BOX_CONTROLS ? node.parentId ?? node.id : node.id);

const fetchTwins = (params: CatalogPageParams, signal: AbortSignal) => twinsService.getTwins(params, signal);
const fetchOntologies = (params: CatalogPageParams, signal: AbortSignal) => ontologyService.getOntologies(params, signal);

/**
 * Page where an entity is managed, opened in a new tab so the overview is not lost. A contextual node
 * has no page of its own: it lives in the graph of its twin.
 */
function entityPage({ kind, entityId, memberOf }: OverviewNodeData): { url: string; label: string } | undefined {
  if (kind === 'context') {
    const twinId = memberOf[0]?.twinId;
    return twinId ? { url: entityUrl(ROUTES.Twins, twinId), label: 'Open twin' } : undefined;
  }
  const route = { twin: ROUTES.Twins, thing: ROUTES.Things, connection: ROUTES.Connections, ontology: ROUTES.Ontologies }[kind];
  return { url: entityUrl(route, entityId), label: `Open ${KIND_APPEARANCE[kind].label.toLowerCase()}` };
}

const entityUrl = (route: ROUTES, entityId: string) => locationUtil.assureBaseUrl(prefixRoute(`${route}/${encodeURIComponent(entityId)}`));

function groupByLabel(edges: Edge[], otherEnd: (e: Edge) => string, labelOf: (id: string) => string): RelationGroup[] {
  const groups = new Map<string, RelationGroup>();
  for (const e of edges) {
    const predicate = String(e.label ?? '');
    if (!groups.has(predicate)) {
      groups.set(predicate, { predicate, items: [] });
    }
    groups.get(predicate)!.items.push({ id: e.id, otherId: otherEnd(e), otherLabel: labelOf(otherEnd(e)) });
  }
  return [...groups.values()];
}

/** Fits the view after each layout: the canvas starts empty, so the initial `fitView` never frames the nodes added later. */
const FitViewOnLayout = ({ layoutVersion }: { layoutVersion: number }) => {
  const { fitView } = useReactFlow();
  useEffect(() => {
    if (layoutVersion === 0) {
      return;
    }
    // Nodes that have just appeared are not measured yet and fitView would leave them out
    // Capped at 1×: with a single node (a twin that starts collapsed) fitView would zoom right into it
    const timeout = setTimeout(() => fitView({ duration: 300, padding: 0.2, maxZoom: 1 }), 50);
    return () => clearTimeout(timeout);
  }, [layoutVersion, fitView]);
  return null;
};

/** Width of the details panel (`detailsPanel` in knowledgeGraph.styles), which covers the right of the canvas. */
const DETAILS_PANEL_WIDTH = 320;

/**
 * Moves the view onto the node the scene asks for (e.g. the box a reference card stands for). The node
 * gets selected, so the details panel opens: it is centred in the part of the canvas left uncovered.
 */
const CenterOnRequest = ({ request }: { request: OverviewScene['state']['centerRequest'] }) => {
  const { getNode, setCenter } = useReactFlow();
  const canvasWidth = useStore((state) => state.width);
  const canvasHeight = useStore((state) => state.height);
  useEffect(() => {
    const node = request && getNode(request.nodeId);
    if (!node?.positionAbsolute || !node.width || !node.height) {
      return;
    }
    const visibleWidth = Math.max(canvasWidth - DETAILS_PANEL_WIDTH, canvasWidth / 2);
    // Room around the node, capped at 1× as when fitting after a layout: a small card would fill the screen
    const zoom = Math.min(1, (visibleWidth * 0.8) / node.width, (canvasHeight * 0.8) / node.height);
    const coveredWidth = canvasWidth - visibleWidth;
    setCenter(
      node.positionAbsolute.x + node.width / 2 + coveredWidth / 2 / zoom,
      node.positionAbsolute.y + node.height / 2,
      { zoom, duration: 400 }
    );
    // Only a new request moves the view: resizing the canvas afterwards does not
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request, getNode, setCenter]);
  return null;
};

export const OverviewRenderer = ({ model }: SceneComponentProps<OverviewScene>) => {
  const styles = useStyles2(getOverviewStyles);
  const graphStyles = useStyles2(getKnowledgeGraphStyles);
  const theme = useTheme2();
  const { canvas, nodes, edges, selectedNodeId, layoutVersion, centerRequest, autoRefreshInterval, isRefreshingStates } = model.useState();
  const [thingFilterKey, setThingFilterKey] = useState(THING_KIND_FILTERS[0].key);
  const thingFilter = THING_KIND_FILTERS.find((f) => f.key === thingFilterKey) ?? THING_KIND_FILTERS[0];

  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const nodeIds = useMemo(() => new Set(nodes.map((n) => n.id)), [nodes]);
  // The lists speak in entities, and an entity may be drawn several times (one copy per twin box)
  const visibleEntityIds = useMemo(() => new Set(nodes.map((n) => n.data.entityNodeId)), [nodes]);

  // Highlighting only changes what is painted, so it is derived here instead of stored in the scene.
  // Hovering lights up nodes without dimming the rest.
  const { displayNodes, displayEdges, edgeCount } = useMemo(() => {
    const focusId = selectedNodeId ?? hoveredNodeId;
    const lit = computeViewHighlight(focusId, nodes, edges, { selected: !!selectedNodeId });
    const dimmed = selectedNodeId ? lit : null;
    const defaultStroke = theme.colors.text.maxContrast;
    const viewNodes = nodes.map((n) => ({
      ...n,
      zIndex: n.type === TWIN_BOX ? BOX_Z_INDEX : CARD_Z_INDEX,
      data: { ...n.data, dimmed: !!dimmed && !dimmed.has(n.id), highlighted: !!lit && lit.has(n.id) && n.id !== focusId },
    }));
    // After all the boxes, as React Flow needs parents before their children
    const displayNodes: Node[] = [
      ...viewNodes,
      ...viewNodes.filter((n) => n.type === TWIN_BOX).map((box) => twinBoxControls(box, box.id === hoveredNodeId || box.id === selectedNodeId)),
    ];
    // Membership is the box itself: "member" edges only serve the explorer
    const drawnEdges = edges.filter((e) => e.data?.kind !== 'member');
    const copiesOfFocus = sameEntityEdges(focusId, nodes, theme.colors.text.secondary);
    const painted = [...drawnEdges, ...copiesOfFocus].map((e) => {
      const isLit = !lit || (lit.has(e.source) && lit.has(e.target));
      const stroke = e.style?.stroke ?? defaultStroke;
      return {
        ...e,
        style: { ...e.style, stroke, strokeWidth: lit && isLit ? 2.5 : 1.5, opacity: isLit ? 1 : 0.2 },
        labelStyle: { opacity: isLit ? 1 : 0.2 },
        markerEnd: { type: MarkerType.ArrowClosed, width: 20, height: 20, color: stroke },
      };
    });
    const displayEdges = toDisplayEdges(painted).map((e) => ({ ...e, zIndex: EDGE_Z_INDEX }));
    // Reference lines only say where a twin's box is: they are not relations of the platform
    return { displayNodes, displayEdges, edgeCount: drawnEdges.filter((e) => e.data?.kind !== 'reference').length };
  }, [nodes, edges, selectedNodeId, hoveredNodeId, theme]);

  // Only changes when the set of visible nodes (or the graph behind them) changes, not while dragging
  const visibleKey = nodes.map((n) => n.id).join('\n');
  const explorerActions = useMemo(() => {
    const index = model.getIndex();
    const visibleIds = visibleKey ? visibleKey.split('\n') : [];
    return {
      onExpand: (id: string, predicate?: string) => model.expandNode(id, predicate),
      onCollapse: (id: string) => model.collapseNode(id),
      onHide: (id: string) => model.hideNode(id),
      collapsible: index ? collapsibleNodes(visibleIds, index) : new Set<string>(),
      getHiddenByPredicate: (id: string) => (index ? hiddenByPredicate(id, new Set(visibleIds), index) : []),
      hiddenPredicates: new Set<string>(),
    };
    // `edges` stands for the graph behind the visible nodes: it changes whenever the index is rebuilt
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, visibleKey, edges.length]);
  const nodeActions = useMemo(
    () => ({ onResizeBox: model.resizeBox, onGoToReferencedBox: model.goToReferencedBox }),
    [model]
  );
  const onNodeClick = useCallback((_e: React.MouseEvent, node: Node) => model.selectNode(boxOfControls(node)), [model]);
  const onPaneClick = useCallback(() => model.selectNode(null), [model]);
  const onNodeMouseEnter = useCallback((_e: React.MouseEvent, node: Node) => setHoveredNodeId(boxOfControls(node)), []);
  const onNodeMouseLeave = useCallback(() => setHoveredNodeId(null), []);

  const isEmpty = nodes.length === 0;

  return (
    <div className={styles.wrapper}>
      <div className={styles.sideColumn}>
        <CatalogList<ItemTwin>
          title="Twins"
          icon={KIND_APPEARANCE.twin.icon}
          itemsName="twins"
          fetchPage={fetchTwins}
          getId={(twin) => twin.id}
          getSecondaryText={(twin) => (twin.countThings !== undefined ? `${twin.countThings} things` : undefined)}
          isOnCanvas={(id) => canvas.twins.includes(id)}
          onAdd={(twin) => model.addTwin(twin.id)}
          onRemove={model.removeNode}
        />
        <CatalogList<ItemOntology>
          title="Ontologies"
          icon={KIND_APPEARANCE.ontology.icon}
          itemsName="ontologies"
          fetchPage={fetchOntologies}
          getId={(ontology) => ontology.id}
          getSecondaryText={(ontology) => (ontology.countThings !== undefined ? `${ontology.countThings} classes` : undefined)}
          isOnCanvas={(id) => canvas.ontologies.includes(id)}
          onAdd={model.addOntology}
          onRemove={(id) => model.removeNode(ontologyNodeId(id))}
        />
      </div>

      <div className={styles.graphColumn}>
        <div className={styles.graphHeader}>
          <div>
            <div className={styles.graphTitle}>Platform overview</div>
            <div className={styles.legend}>
              {Object.entries(KIND_APPEARANCE).map(([kind, { label, color }]) => (
                <span key={kind} className={styles.legendItem}>
                  <span className={styles.legendSwatch} style={{ backgroundColor: color }} /> {label}
                </span>
              ))}
            </div>
          </div>
          <div className={styles.headerActions}>
            <RefreshPicker
              text="Reload"
              tooltip="Reload the state of the Things on the canvas now, or choose how often it reloads by itself"
              intervals={AUTO_REFRESH_INTERVALS}
              value={autoRefreshInterval}
              isLoading={isRefreshingStates}
              onRefresh={model.refreshVisibleThingStates}
              onIntervalChanged={model.setAutoRefreshInterval}
            />
            <Button variant="secondary" icon="trash-alt" onClick={model.clearCanvas} disabled={isEmpty}>
              Clear canvas
            </Button>
          </div>
        </div>

        <div className={styles.canvasContainer}>
          <ExplorerActionsContext.Provider value={explorerActions}>
            <EdgeBendContext.Provider value={model.setEdgeBend}>
              <OverviewNodeActionsContext.Provider value={nodeActions}>
                <GraphCanvas
                  nodes={displayNodes}
                  edges={displayEdges}
                  nodeTypes={overviewNodeTypes}
                  onNodesChange={model.onNodesChange}
                  onNodeClick={onNodeClick}
                  onPaneClick={onPaneClick}
                  onNodeMouseEnter={onNodeMouseEnter}
                  onNodeMouseLeave={onNodeMouseLeave}
                  nodesConnectable={false}
                  elementsSelectable
                  // Raising a selected box would cover the edges inside it again
                  elevateNodesOnSelect={false}
                  stats={isEmpty ? undefined : `${nodes.length} nodes · ${edgeCount} edges`}
                  controls={
                    <ControlButton onClick={model.relayout} title="Relayout" disabled={isEmpty}>
                      <Icon name="sitemap" />
                    </ControlButton>
                  }
                >
                  <FitViewOnLayout layoutVersion={layoutVersion} />
                  <CenterOnRequest request={centerRequest} />
                </GraphCanvas>
              </OverviewNodeActionsContext.Provider>
            </EdgeBendContext.Provider>
          </ExplorerActionsContext.Provider>

          {isEmpty && (
            <>
              <EmptyStateIcon icon="apps" />
              <CanvasHint
                learnMore={{
                  label: 'New here? Learn how OpenTwinsV2 works',
                  onClick: () => window.open(OPENTWINS_DOCS_URL, '_blank', 'noopener,noreferrer'),
                }}
              >
                Add twins, ontologies or Things from the lists to see how they relate.
                <br />
                Each twin is a box with its members; a Thing shared by several twins appears in each of them.
              </CanvasHint>
            </>
          )}

          {selectedNodeId && nodeIds.has(selectedNodeId) && (
            <OverviewDetailsPanel model={model} nodeId={selectedNodeId} styles={styles} graphStyles={graphStyles} />
          )}
        </div>
      </div>

      <div className={styles.sideColumn}>
        <CatalogList<WoTThing>
          title="Things"
          icon={KIND_APPEARANCE.thing.icon}
          itemsName="things"
          fetchPage={thingFilter.fetch}
          getId={(thing) => thing.id}
          getPrimaryText={(thing) => thing.title || thing.id}
          getSecondaryText={(thing) => (thing.title && thing.title !== thing.id ? thing.id : undefined)}
          isOnCanvas={(id) => visibleEntityIds.has(id)}
          onAdd={(thing) => model.addThing(thing.id, thing)}
          onRemove={model.removeNode}
          toolbar={
            <RadioButtonGroup
              size="sm"
              fullWidth
              options={THING_KIND_FILTERS.map(({ key, label }) => ({ value: key, label }))}
              value={thingFilterKey}
              onChange={setThingFilterKey}
            />
          }
        />
      </div>
    </div>
  );
};

/**
 * Read-only summary of the entity behind the selected node (the same for all its copies), with all its
 * relations on the canvas; changes are made in the page of each entity.
 */
const OverviewDetailsPanel = ({ model, nodeId, styles, graphStyles }: {
  model: OverviewScene;
  nodeId: string;
  styles: ReturnType<typeof getOverviewStyles>;
  graphStyles: ReturnType<typeof getKnowledgeGraphStyles>;
}) => {
  const { nodes, data } = model.useState();
  const selectedNode = nodes.find((n) => n.id === nodeId);
  const entityNodeId = selectedNode?.data.entityNodeId;
  const entityGraph = model.getEntityGraph();
  const entity = entityGraph.nodes.find((n) => n.id === entityNodeId);
  if (!entityNodeId || !entity) {
    return null;
  }
  const info: OverviewNodeData = entity.data;
  const appearance = KIND_APPEARANCE[info.kind];
  const thing = data.thingDescriptions[info.entityId];
  const labelOf = (id: string) => entityGraph.nodes.find((n) => n.id === id)?.data.label ?? id;

  const page = entityPage(info);
  const outGroups = groupByLabel(entityGraph.edges.filter((e) => e.source === entityNodeId), (e) => e.target, labelOf);
  const inGroups = groupByLabel(entityGraph.edges.filter((e) => e.target === entityNodeId), (e) => e.source, labelOf);

  return (
    <div className={graphStyles.detailsPanel}>
      <div className={graphStyles.detailsHeader}>
        <h3 className={graphStyles.detailsTitle}>{info.label}</h3>
        <IconButton name="times" onClick={() => model.selectNode(null)} tooltip="Close details" />
      </div>
      <div className={graphStyles.detailsContent}>
        <div className={styles.detailsTopActions}>
          {/* A reference card is centred on the box it stands for: that is the twin the user is after */}
          <Button
            size="sm"
            variant="secondary"
            icon="crosshair"
            onClick={() => (selectedNode?.data.isReference ? model.goToReferencedBox(nodeId) : model.centerOn(nodeId))}
          >
            Center in view
          </Button>
          {page && (
            <LinkButton size="sm" icon="external-link-alt" href={page.url} target="_blank" rel="noopener">
              {page.label}
            </LinkButton>
          )}
        </div>
        <div className={styles.detailsSummary}>
          <div className={graphStyles.typeTags}>
            <span className={graphStyles.tag} style={{ borderColor: appearance.color }}>
              <Icon name={appearance.icon} size="xs" /> {appearance.label}
            </span>
            {info.types.map((type) => (
              <span key={type} className={graphStyles.tag}>{type}</span>
            ))}
          </div>
          <div className={styles.entityId}>{info.entityId}</div>
          {thing?.description && <p>{thing.description}</p>}
          {info.kind === 'context' && (
            <p className={graphStyles.emptyText}>Contextual node of the twin graph: it has no Thing behind it.</p>
          )}
          {info.error && <div className={styles.nodeError}>{info.error}</div>}
        </div>

        {info.memberOf.length > 0 && (
          <>
            <div className={graphStyles.sectionTitle}>Member of · {info.memberOf.length}</div>
            <div className={graphStyles.typeTags}>
              {info.memberOf.map(({ twinId, color }) => (
                <span key={twinId} className={`${graphStyles.tag} ${graphStyles.interactiveTag}`} style={{ borderColor: color }}
                  onClick={() => model.focusEntity(twinId)} title={`Select ${twinId}`}>
                  {labelOf(twinId)}
                </span>
              ))}
            </div>
          </>
        )}

        <div className={graphStyles.sectionTitle}>Relations (Out) · {outGroups.reduce((n, g) => n + g.items.length, 0)}</div>
        {outGroups.length > 0
          ? <RelationGroups key={`out-${nodeId}`} groups={outGroups} direction="out" onNavigate={model.focusEntity} />
          : <div className={graphStyles.emptyText}>No outgoing relations on the canvas</div>}

        <div className={graphStyles.sectionTitle}>Relations (In) · {inGroups.reduce((n, g) => n + g.items.length, 0)}</div>
        {inGroups.length > 0
          ? <RelationGroups key={`in-${nodeId}`} groups={inGroups} direction="in" onNavigate={model.focusEntity} />
          : <div className={graphStyles.emptyText}>No incoming relations on the canvas</div>}

        {info.hiddenRelated.length > 0 && (
          <>
            <div className={graphStyles.sectionTitle}>Not on the canvas · {info.hiddenRelated.length}</div>
            <div className={graphStyles.typeTags}>
              {info.hiddenRelated.map((id) => (
                <span key={id} className={`${graphStyles.tag} ${graphStyles.interactiveTag}`} onClick={() => model.addThing(id)} title="Add to the canvas">
                  {id}
                </span>
              ))}
            </div>
          </>
        )}

        {info.removable && (
          <div className={styles.detailsActions}>
            <Button size="sm" variant="secondary" icon="times" onClick={() => model.removeNode(nodeId)}>
              Remove from canvas
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
