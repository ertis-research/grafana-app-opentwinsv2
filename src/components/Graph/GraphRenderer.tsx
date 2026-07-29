import { SceneComponentProps } from "@grafana/scenes"
import React, { useCallback } from "react"
import ReactFlow, { Background, Controls, Node } from "reactflow";
import { GraphScene } from "./GraphScene";
import { nodeTypes } from "./nodes/nodeTypes";
import { IconButton, useStyles2 } from "@grafana/ui";
import { getStyles } from "./graph.styles";

export const GraphRenderer = ({ model }: SceneComponentProps<GraphScene>) => {
    const styles = useStyles2(getStyles)
    const state = model.useState();

    const onNodeClick = useCallback((event: React.MouseEvent, node: Node) => {
        model.selectNode(node.id);
        if (!node.data.expanded) { model.expandNode(node.id); }
    }, [model]);

    const onPaneClick = useCallback(() => { model.selectNode(null); }, [model]);
    const selectedNodeData = state.selectedNodeId ? state.allNodes.find((n: any) => n.id === state.selectedNodeId)?.data : null;
    const outgoingRelations = state.selectedNodeId ? state.allEdges.filter((e: any) => e.source === state.selectedNodeId) : [];

    return (<div className={styles.container}>
        <ReactFlow
            nodes={state.nodes}
            edges={state.edges}
            nodeTypes={nodeTypes}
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
            <Controls position="top-left"/>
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
                    ? selectedNodeData.types.map((t: string) => (
                      <span
                        key={t}
                        className={`${styles.tag} ${styles.interactiveTag}`}
                        style={{ borderColor: selectedNodeData.color }}
                        onClick={() => model.navigateToNode(t)}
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
                {outgoingRelations.length > 0
                  ? (
                    <div className={styles.relationsList}>
                      {outgoingRelations.map(edge => {
                        const targetNode = state.allNodes.find(n => n.id === edge.target);
                        return (
                          <div
                            key={edge.id}
                            className={styles.relationItem}
                            onClick={() => model.navigateToNode(edge.target)}
                          >
                            <span className={styles.relationLabel}>{edge.label}</span>
                            <span className={styles.relationTarget}>➔ {targetNode?.data?.label || edge.target}</span>
                          </div>
                        );
                      })}
                    </div>
                  )
                  : <div className={styles.emptyText}>No outgoing relations</div>
                }
              </div>
            </div>
          )}
          <div className={styles.controls}>
            <span className={styles.nodeCount}>{state.nodes.length} nodes · {state.edges.length} edges</span>
        </div>
    </div>
        
    ) 
        

}
