import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ControlButton, Edge, MarkerType, Node, useReactFlow } from 'reactflow';
import { Button, Icon, IconButton, LinkButton, RadioButtonGroup, useStyles2, useTheme2 } from '@grafana/ui';
import { SceneComponentProps } from '@grafana/scenes';
import { locationUtil } from '@grafana/data';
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
import { KIND_APPEARANCE, overviewNodeTypes } from './OverviewNode';
import { OverviewNodeData, computeOverviewHighlight, ontologyNodeId, twinColor } from './overviewGraph';
import { getOverviewStyles } from './overview.styles';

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

export const OverviewRenderer = ({ model }: SceneComponentProps<OverviewScene>) => {
  const styles = useStyles2(getOverviewStyles);
  const graphStyles = useStyles2(getKnowledgeGraphStyles);
  const theme = useTheme2();
  const { canvas, nodes, edges, selectedNodeId, layoutVersion } = model.useState();
  const [thingFilterKey, setThingFilterKey] = useState(THING_KIND_FILTERS[0].key);
  const thingFilter = THING_KIND_FILTERS.find((f) => f.key === thingFilterKey) ?? THING_KIND_FILTERS[0];

  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const nodeIds = useMemo(() => new Set(nodes.map((n) => n.id)), [nodes]);

  // Highlighting only changes what is painted, so it is derived here instead of stored in the scene.
  // Hovering lights up nodes without dimming the rest.
  const { displayNodes, displayEdges, relationCount } = useMemo(() => {
    const focusId = selectedNodeId ?? hoveredNodeId;
    // Only a selected Thing lights up the whole twins it belongs to; hovering it shows its neighbours
    const lit = computeOverviewHighlight(focusId, nodes, edges, { wholeTwinsOfMembers: !!selectedNodeId });
    const dimmed = selectedNodeId ? lit : null;
    // The members of a twin glow in the colour of the twin, the same as their membership dots
    const focusIsTwin = nodes.some((n) => n.id === focusId && n.data.kind === 'twin');
    const highlightColor = focusIsTwin ? twinColor(focusId!) : undefined;
    const defaultStroke = theme.colors.text.maxContrast;
    const displayNodes = nodes.map((n) => ({
      ...n,
      data: {
        ...n.data,
        dimmed: !!dimmed && !dimmed.has(n.id),
        highlighted: !!lit && lit.has(n.id) && n.id !== focusId,
        highlightColor,
      },
    }));
    // Membership is shown by the dots and the highlight: a "member" arrow per Thing overloads the graph
    const drawnEdges = edges.filter((e) => e.data?.kind !== 'member');
    const painted = drawnEdges.map((e) => {
      const isLit = !lit || (lit.has(e.source) && lit.has(e.target));
      const stroke = e.style?.stroke ?? defaultStroke;
      return {
        ...e,
        style: { ...e.style, stroke, strokeWidth: lit && isLit ? 2.5 : 1.5, opacity: isLit ? 1 : 0.2 },
        labelStyle: { opacity: isLit ? 1 : 0.2 },
        markerEnd: { type: MarkerType.ArrowClosed, width: 20, height: 20, color: stroke },
      };
    });
    return { displayNodes, displayEdges: toDisplayEdges(painted), relationCount: drawnEdges.length };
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
  const onNodeClick = useCallback((_e: React.MouseEvent, node: Node) => model.selectNode(node.id), [model]);
  const onPaneClick = useCallback(() => model.selectNode(null), [model]);
  const onNodeMouseEnter = useCallback((_e: React.MouseEvent, node: Node) => setHoveredNodeId(node.id), []);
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
          <Button variant="secondary" fill="outline" size="sm" icon="trash-alt" onClick={model.clearCanvas} disabled={isEmpty}>
            Clear canvas
          </Button>
        </div>

        <div className={styles.canvasContainer}>
          <ExplorerActionsContext.Provider value={explorerActions}>
            <EdgeBendContext.Provider value={model.setEdgeBend}>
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
                stats={isEmpty ? undefined : `${nodes.length} nodes · ${relationCount} relations`}
                controls={
                  <ControlButton onClick={model.relayout} title="Relayout" disabled={isEmpty}>
                    <Icon name="sitemap" />
                  </ControlButton>
                }
              >
                <FitViewOnLayout layoutVersion={layoutVersion} />
              </GraphCanvas>
            </EdgeBendContext.Provider>
          </ExplorerActionsContext.Provider>

          {isEmpty && (
            <div className={styles.emptyState}>
              <Icon name="apps" size="xxl" />
              <p>
                Add twins, ontologies or Things from the lists to see how they relate.
                <br />
                Things shared by several twins appear only once.
              </p>
            </div>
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
          isOnCanvas={(id) => nodeIds.has(id)}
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

/** Read-only summary of the selected node; changes are made in the page of each entity. */
const OverviewDetailsPanel = ({ model, nodeId, styles, graphStyles }: {
  model: OverviewScene;
  nodeId: string;
  styles: ReturnType<typeof getOverviewStyles>;
  graphStyles: ReturnType<typeof getKnowledgeGraphStyles>;
}) => {
  const { nodes, edges, data } = model.useState();
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) {
    return null;
  }
  const info: OverviewNodeData = node.data;
  const appearance = KIND_APPEARANCE[info.kind];
  const thing = data.thingDescriptions[info.entityId];
  const labelOf = (id: string) => nodes.find((n) => n.id === id)?.data.label ?? id;

  const page = entityPage(info);
  const outGroups = groupByLabel(edges.filter((e) => e.source === nodeId), (e) => e.target, labelOf);
  const inGroups = groupByLabel(edges.filter((e) => e.target === nodeId), (e) => e.source, labelOf);

  return (
    <div className={graphStyles.detailsPanel}>
      <div className={graphStyles.detailsHeader}>
        <h3 className={graphStyles.detailsTitle}>{info.label}</h3>
        <IconButton name="times" onClick={() => model.selectNode(null)} tooltip="Close details" />
      </div>
      <div className={graphStyles.detailsContent}>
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

        {info.memberOf.length > 0 && (
          <>
            <div className={graphStyles.sectionTitle}>Member of · {info.memberOf.length}</div>
            <div className={graphStyles.typeTags}>
              {info.memberOf.map(({ twinId, color }) => (
                <span key={twinId} className={`${graphStyles.tag} ${graphStyles.interactiveTag}`} style={{ borderColor: color }}
                  onClick={() => model.selectNode(twinId)} title={`Select ${twinId}`}>
                  {labelOf(twinId)}
                </span>
              ))}
            </div>
          </>
        )}

        <div className={graphStyles.sectionTitle}>Relations (Out) · {outGroups.reduce((n, g) => n + g.items.length, 0)}</div>
        {outGroups.length > 0
          ? <RelationGroups key={`out-${nodeId}`} groups={outGroups} direction="out" onNavigate={model.selectNode} />
          : <div className={graphStyles.emptyText}>No outgoing relations on the canvas</div>}

        <div className={graphStyles.sectionTitle}>Relations (In) · {inGroups.reduce((n, g) => n + g.items.length, 0)}</div>
        {inGroups.length > 0
          ? <RelationGroups key={`in-${nodeId}`} groups={inGroups} direction="in" onNavigate={model.selectNode} />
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

        <div className={styles.detailsActions}>
          {page && (
            <LinkButton size="sm" icon="external-link-alt" href={page.url} target="_blank" rel="noopener">
              {page.label}
            </LinkButton>
          )}
          {info.removable && (
            <Button size="sm" variant="secondary" icon="times" onClick={() => model.removeNode(nodeId)}>
              Remove from canvas
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
