import React, { useCallback, useEffect, useMemo } from 'react';
import { useEdgesState, useNodesState } from 'reactflow';

import { GraphCanvas } from '../core/GraphCanvas';
import { EdgeBendContext } from '../core/EdgeBendContext';
import { Bend } from '../core/edges/edgeGeometry';
import { toDisplayEdges } from '../core/edges/edgeRouting';
import { thingDescriptionNodeTypes } from './nodeTypes';
import { parseThingDescription } from './thingDescriptionParser';
import { StateWrapper } from 'services/thingService';

/** Graph of a single Thing: its properties and current state, events, links and subscriptions. */
export const ThingDescriptionGraph = ({ thing, thingState }: { thing: any; thingState: StateWrapper }) => {
  const { nodes: initialNodes, edges: initialEdges } = parseThingDescription(thing, thingState);
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    const { nodes: newNodes, edges: newEdges } = parseThingDescription(thing, thingState.data);
    setNodes(newNodes);
    setEdges(newEdges);
  }, [thing, thingState, setNodes, setEdges]);

  // Same edge drawing as the other graphs: parallel edges in lanes, reverse pairs merged
  const displayEdges = useMemo(() => toDisplayEdges(edges), [edges]);
  const setEdgeBend = useCallback(
    (edgeId: string, bend: Bend | null) =>
      setEdges((current) => current.map((e) => (e.id === edgeId ? { ...e, data: { ...e.data, bend: bend ?? undefined } } : e))),
    [setEdges]
  );

  return (
    <EdgeBendContext.Provider value={setEdgeBend}>
      <GraphCanvas
        nodes={nodes}
        edges={displayEdges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={thingDescriptionNodeTypes}
      />
    </EdgeBendContext.Provider>
  );
};
