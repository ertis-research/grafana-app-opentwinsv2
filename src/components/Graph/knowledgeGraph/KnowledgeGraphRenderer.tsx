import { SceneComponentProps } from "@grafana/scenes"
import React, { useCallback, useMemo } from "react"
import ReactFlow, { ControlButton, Controls, Edge, Node, Panel } from "reactflow";
import { GraphScene, SHOW_ALL_MAX_NODES } from "./KnowledgeGraphScene";
import { nodeTypes } from "../thingDescription/nodeTypes";
import { Icon, IconButton, useStyles2 } from "@grafana/ui";
import { getStyles } from "./knowledgeGraph.styles";
import { GraphActionsContext } from "./ExplorerActionsContext";
import { edgeTypes } from "../core/edges/edgeTypes";
import { GraphSearch } from "./KnowledgeGraphSearch";
import { computeRemoval, hiddenByPredicate } from "./jsonLdGraphParser";
import { toDisplayEdges } from "../core/edges/edgeRouting";
import { Bend } from "../core/edges/edgeGeometry";
import { applyViewFilters } from "./viewFilters";
import { RelationGroup, RelationGroups } from "./RelationGroups";
import { GraphLegend } from "./KnowledgeGraphLegend";
import { GraphBackground } from "../GraphBackground";
import { GraphIndex } from "./graphIndex";

// Agrupa aristas por predicado (grupos más grandes primero)
function groupRelations(edges: Edge[], otherEnd: (e: Edge) => string, idx: GraphIndex): RelationGroup[] {
  const groups = new Map<string, RelationGroup>();
  for (const e of edges) {
    const predicate = String(e.label ?? '');
    if (!groups.has(predicate)) { groups.set(predicate, { predicate, items: [] }); }
    const otherId = otherEnd(e);
    groups.get(predicate)!.items.push({ id: e.id, otherId, otherLabel: idx.nodesById.get(otherId)?.data.label ?? otherId });
  }
  return [...groups.values()].sort((a, b) => b.items.length - a.items.length || a.predicate.localeCompare(b.predicate));
}

export const GraphRenderer = ({ model }: SceneComponentProps<GraphScene>) => {
  const styles = useStyles2(getStyles)
  const state = model.useState();

  const tooLarge = state.allNodes.length > SHOW_ALL_MAX_NODES;
  const everythingShown = state.nodes.length >= state.allNodes.length;

  const onNodeClick = useCallback((_e: React.MouseEvent, node: Node) => {
    model.selectNode(node.id);            // ya no expande
  }, [model]);

  // Solo cambia cuando cambia el conjunto de nodos visibles (no al moverlos)
  const visibleKey = state.nodes.map(n => n.id).join('\n');
  const collapsible = useMemo(() => {
    const idx = model.getIndex();
    const set = new Set<string>();
    if (!idx || !visibleKey) { return set; }
    const visible = visibleKey.split('\n').map(id => ({ id }));
    for (const { id } of visible) {
      if (computeRemoval(id, visible, idx, 'children').removed.size > 0) { set.add(id); }
    }
    return set;
  }, [model, visibleKey]);

  const hiddenPredicateSet = useMemo(() => new Set(state.hiddenPredicates), [state.hiddenPredicates]);

  const actions = useMemo(() => ({
    onExpand: (id: string, predicate?: string) => model.expandNode(id, predicate),
    onCollapse: (id: string) => model.collapseNode(id),
    onHide: (id: string) => model.hideNode(id),
    onEdgeBend: (id: string, bend: Bend | null) => model.setEdgeBend(id, bend),
    collapsible,
    getHiddenByPredicate: (id: string) => {
      const idx = model.getIndex();
      return idx ? hiddenByPredicate(id, new Set(model.state.nodes.map(n => n.id)), idx) : [];
    },
    hiddenPredicates: hiddenPredicateSet,
  }), [model, collapsible, hiddenPredicateSet]);

  // filtros de visualización (leyenda): solo afectan a lo que se pinta
  const shown = useMemo(
    () => applyViewFilters(state.nodes, state.edges, state.hiddenTypes, state.hiddenPredicates),
    [state.nodes, state.edges, state.hiddenTypes, state.hiddenPredicates]
  );
  const displayEdges = useMemo(() => toDisplayEdges(shown.edges), [shown.edges]);
  const filtered = state.hiddenTypes.length > 0 || state.hiddenPredicates.length > 0;

  const onPaneClick = useCallback(() => { model.selectNode(null); }, [model]);
  const selectedNodeData = useMemo(() => {
    const idx = model.getIndex();
    return state.selectedNodeId ? idx?.nodesById.get(state.selectedNodeId)?.data ?? null : null;
  }, [model, state.selectedNodeId]);

  const { outGroups, inGroups, outCount, inCount, instanceGroups, instanceCount } = useMemo(() => {
    const idx = model.getIndex();
    const id = state.selectedNodeId;
    if (!idx || !id) { return { outGroups: [], inGroups: [], outCount: 0, inCount: 0, instanceGroups: [], instanceCount: 0 }; }
    const outgoing = idx.outgoing.get(id) ?? [];
    const incoming = idx.incoming.get(id) ?? [];
    // nodos que tienen a este como @type (no son aristas del grafo: salen del índice)
    const instances = (idx.instancesByType.get(id) ?? []).map(otherId => ({
      id: otherId, otherId, otherLabel: idx.nodesById.get(otherId)?.data.label ?? otherId,
    }));
    return {
      outGroups: groupRelations(outgoing, e => e.target, idx),
      inGroups: groupRelations(incoming, e => e.source, idx),
      outCount: outgoing.length,
      inCount: incoming.length,
      instanceGroups: instances.length ? [{ predicate: 'instances', items: instances }] : [],
      instanceCount: instances.length,
    };
  }, [model, state.selectedNodeId]);

  return (
    <GraphActionsContext.Provider value={actions}>
      <div className={styles.container}>
        <ReactFlow
          nodes={shown.nodes}
          edges={displayEdges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={model.onNodesChange}
          onNodeClick={onNodeClick}
          onPaneClick={onPaneClick}
          nodesConnectable={false}
          elementsSelectable={true}
          fitView
          minZoom={0.1}
          maxZoom={1.5}
        >
          <GraphBackground />
          <Controls position="top-left">
            <ControlButton onClick={() => model.relayout()} title="Relayout">
              <Icon name="sitemap" />
            </ControlButton>
            <ControlButton
              onClick={() => model.showAll()}
              disabled={tooLarge || everythingShown}
              title={
                tooLarge
                  ? `Graph too large to show at once (${state.allNodes.length} nodes, max ${SHOW_ALL_MAX_NODES})`
                  : 'Show all'
              }
            >
              <Icon name="eye" />
            </ControlButton>
          </Controls>
          <Panel position="top-right" className={styles.topRightPanel}>
            <GraphSearch key={state.allNodes.length} model={model} />
            {state.allNodes.length > 0 && (
              <GraphLegend
                model={model}
                allNodes={state.allNodes}
                allEdges={state.allEdges}
                shownNodes={shown.nodes}
                shownEdges={shown.edges}
                hiddenTypes={state.hiddenTypes}
                hiddenPredicates={state.hiddenPredicates}
              />
            )}
          </Panel>
        </ReactFlow>
        {selectedNodeData && (
          <div className={styles.detailsPanel}>
            <div className={styles.detailsHeader}>
              <h3 className={styles.detailsTitle}>{selectedNodeData.label}</h3>
              <IconButton name="times" onClick={() => model.selectNode(null)} tooltip="Close details" />
            </div>

            <div className={styles.detailsContent}>
              <div className={styles.sectionTitle}>Types / Classes</div>
              <div className={styles.typeTags}>
                {selectedNodeData.types?.length
                  ? selectedNodeData.types.map((t: string, i: number) => (
                    <span key={t + i}
                      className={`${styles.tag} ${styles.interactiveTag}`}
                      style={{ borderColor: selectedNodeData.color }}
                      onClick={() => model.navigateToNode(selectedNodeData.typeIds?.[i] ?? t)}
                      title={`Navigate to ${t}`}
                    >
                      {t}
                    </span>
                  ))
                  : <span className={styles.emptyText}>No types defined</span>
                }
              </div>

              <div className={styles.sectionTitle}>Properties</div>
              {selectedNodeData.properties && Object.keys(selectedNodeData.properties).length > 0
                ? (
                  <div className={styles.propertiesList}>
                    {Object.entries(selectedNodeData.properties).map(([key, value]) => (
                      <div key={key} className={styles.propertyItem}>
                        <span className={styles.propertyKey}>{key}</span>
                        <span className={styles.propertyValue}>{String(value)}</span>
                      </div>
                    ))}
                  </div>
                )
                : <div className={styles.emptyText}>No literal properties</div>
              }

              {instanceCount > 0 && (
                <>
                  <div className={styles.sectionTitle}>Instances · {instanceCount}</div>
                  <RelationGroups key={`inst-${state.selectedNodeId}`} groups={instanceGroups}
                    flat onNavigate={id => model.navigateToNode(id)} />
                </>
              )}

              <div className={styles.sectionTitle}>Relations (Out) · {outCount}</div>
              {outGroups.length > 0
                ? <RelationGroups key={`out-${state.selectedNodeId}`} groups={outGroups} direction="out"
                    onNavigate={id => model.navigateToNode(id)} />
                : <div className={styles.emptyText}>No outgoing relations</div>}

              <div className={styles.sectionTitle}>Relations (In) · {inCount}</div>
              {inGroups.length > 0
                ? <RelationGroups key={`in-${state.selectedNodeId}`} groups={inGroups} direction="in"
                    onNavigate={id => model.navigateToNode(id)} />
                : <div className={styles.emptyText}>No incoming relations</div>}
            </div>
          </div>
        )}
        <div className={styles.controls}>
          <span className={styles.nodeCount}>
            {filtered
              ? `${shown.nodes.length} shown · ${state.nodes.length} of ${state.allNodes.length} nodes · `
                + `${shown.edges.length} shown · ${state.edges.length} of ${state.allEdges.length} edges`
              : `${state.nodes.length} of ${state.allNodes.length} nodes · ${state.edges.length} of ${state.allEdges.length} edges`}
          </span>
        </div>
      </div>
    </GraphActionsContext.Provider>
  )


}
