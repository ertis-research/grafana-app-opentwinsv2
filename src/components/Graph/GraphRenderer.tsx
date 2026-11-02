import { SceneComponentProps } from "@grafana/scenes"
import React, { useCallback, useMemo } from "react"
import ReactFlow, { Background, ControlButton, Controls, Node, Panel } from "reactflow";
import { GraphScene, SHOW_ALL_MAX_NODES } from "./GraphScene";
import { nodeTypes } from "./nodes/nodeTypes";
import { Icon, IconButton, useStyles2 } from "@grafana/ui";
import { getStyles } from "./graph.styles";
import { GraphActionsContext } from "./graph.context";
import { edgeTypes } from "./edges/edgeTypes";
import { GraphSearch } from "./GraphSearch";
import { computeRemoval } from "./utils/ontologyParser";
import { toDisplayEdges } from "./utils/edgeRouting";
import { Bend } from "./edges/edgeGeometry";

export const GraphRenderer = ({ model }: SceneComponentProps<GraphScene>) => {
  const styles = useStyles2(getStyles)
  const state = model.useState();
  const MAX_RELATIONS = 100;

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

  const actions = useMemo(() => ({
    onExpand: (id: string) => model.expandNode(id),
    onCollapse: (id: string) => model.collapseNode(id),
    onHide: (id: string) => model.hideNode(id),
    onEdgeBend: (id: string, bend: Bend | null) => model.setEdgeBend(id, bend),
    collapsible,
  }), [model, collapsible]);

  const displayEdges = useMemo(() => toDisplayEdges(state.edges), [state.edges]);

  const onPaneClick = useCallback(() => { model.selectNode(null); }, [model]);
  const selectedNodeData = useMemo(() => {
    const idx = model.getIndex();
    return state.selectedNodeId ? idx?.nodesById.get(state.selectedNodeId)?.data ?? null : null;
  }, [model, state.selectedNodeId]);

  const { relations, totalRelations } = useMemo(() => {
    const idx = model.getIndex();
    const edges = state.selectedNodeId ? idx?.outgoing.get(state.selectedNodeId) ?? [] : [];
    return {
      totalRelations: edges.length,
      relations: edges.slice(0, MAX_RELATIONS).map(e => ({
        id: e.id,
        label: e.label,
        target: e.target,
        targetLabel: idx?.nodesById.get(e.target)?.data.label ?? e.target,
      })),
    };
  }, [model, state.selectedNodeId]);

  return (
    <GraphActionsContext.Provider value={actions}>
      <div className={styles.container}>
        <ReactFlow
          nodes={state.nodes}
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
          <Background color="#ccc" gap={16} />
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
          <Panel position="top-right">
            <GraphSearch key={state.allNodes.length} model={model} />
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

              <div className={styles.sectionTitle}>Relations (Out)</div>
              {relations.length > 0 ? (
                <div className={styles.relationsList}>
                  {relations.map(r => (
                    <div key={r.id} className={styles.relationItem} onClick={() => model.navigateToNode(r.target)}>
                      <span className={styles.relationLabel}>{r.label}</span>
                      <span className={styles.relationTarget}>➔ {r.targetLabel}</span>
                    </div>
                  ))}
                  {totalRelations > relations.length && (
                    <div className={styles.emptyText}>… and {totalRelations - relations.length} more</div>
                  )}
                </div>
              ) : <div className={styles.emptyText}>No outgoing relations</div>}
            </div>
          </div>
        )}
        <div className={styles.controls}>
          <span className={styles.nodeCount}>{state.nodes.length} nodes · {state.edges.length} edges</span>
        </div>
      </div>
    </GraphActionsContext.Provider>
  )


}
