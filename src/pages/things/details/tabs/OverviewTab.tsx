import React, { useEffect } from 'react';
import ReactFlow, { Controls, useEdgesState, useNodesState } from 'reactflow';
//@ts-ignore
import 'reactflow/dist/style.css';
import { getThingDetailsStyles } from '../thingDetails.styles';
import { useStyles2 } from '@grafana/ui';
import { nodeTypes } from 'components/Graph/nodes/nodeTypes';
import { parseThingDescription } from 'components/Graph/utils/wotParser';
import { GraphBackground } from 'components/Graph/GraphBackground';
import { StateWrapper } from 'services/thingService';

export const OverviewTab: React.FC<{ thing: any, thingState: StateWrapper }> = ({ thing, thingState }) => {
  // Generate nodes and edges based on the Thing and its links
  const styles = useStyles2(getThingDetailsStyles);
  //const theme = useTheme2()

  const { nodes: initialNodes, edges: initialEdges } = parseThingDescription(thing, thingState);
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    const { nodes: newNodes, edges: newEdges } = parseThingDescription(thing, thingState.data);
    setNodes(newNodes);
    setEdges(newEdges);
  }, [thing, thingState, setNodes, setEdges]);

  return (
    <>
      <h3>Overview</h3>
      {thing.description && (
        <div className={styles.dataCard} style={{flex: "none"}}>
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
          <GraphBackground />
          <Controls />
        </ReactFlow>
      </div>
    </>
  );
};
