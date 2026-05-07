import React, { useEffect } from 'react';
import ReactFlow, { Background, Controls, useEdgesState, useNodesState } from 'reactflow';
//@ts-ignore
import 'reactflow/dist/style.css';
import { getThingDetailsStyles } from '../thingDetailsScene.styles';
import { useStyles2 } from '@grafana/ui';
import { fromThingToGraph } from 'utils/graph/utils.graph';
import { nodeTypes } from 'utils/graph/Nodes/nodeTypes';

export const OverviewTab: React.FC<{ thing: any, thingState: Record<string, any> }> = ({ thing, thingState }) => {
  // Generate nodes and edges based on the Thing and its links
  const styles = useStyles2(getThingDetailsStyles);
  //const theme = useTheme2()

  const { nodes: initialNodes, edges: initialEdges } = fromThingToGraph(thing, thingState);
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    const { nodes: newNodes, edges: newEdges } = fromThingToGraph(thing, thingState);
    setNodes(newNodes);
    setEdges(newEdges);
  }, [thing, thingState, setNodes, setEdges]);

  return (
    <>
      <h3>Overview</h3>
      {thing.description && (
        <div className={styles.dataCard}>
          <div className={styles.dataHeader}>Description</div>
          <p style={{ margin: 0 }}>{thing.description}</p>
        </div>
      )}
      <div className={styles.reactFlowContainer}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          fitView
          nodeTypes={nodeTypes}>
          <Background color="#ccc" gap={16} />
          <Controls />
        </ReactFlow>
      </div>
    </>
  );
};
