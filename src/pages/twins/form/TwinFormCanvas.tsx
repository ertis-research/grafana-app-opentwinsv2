import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactFlow, { ConnectionLineType, ControlButton, Controls, Edge, MarkerType, Node, ReactFlowInstance, XYPosition } from 'reactflow';
import { Icon, Menu, useStyles2, useTheme2 } from '@grafana/ui';
//@ts-ignore
import 'reactflow/dist/style.css';

import { TwinFormScene } from './TwinFormScene';
import { twinFormNodeTypes } from './TwinFormNodes';
import { getStyles as getGraphStyles } from 'components/Graph/graph.styles';
import { TwinFlowEdge, TwinFlowNode, TwinFormMode, TwinNodeDisplayData, TwinNodeKind } from './twinForm.types';
import { edgeTypes, EdgeType } from 'components/Graph/edges/edgeTypes';
import { GraphActionsContext } from 'components/Graph/graph.context';
import { GraphBackground } from 'components/Graph/GraphBackground';
import { Bend } from 'components/Graph/edges/edgeGeometry';
import { toDisplayEdges } from 'components/Graph/utils/edgeRouting';

type ContextMenuState =
  | { kind: 'pane'; x: number; y: number; flowPosition: XYPosition }
  | { kind: 'node'; x: number; y: number; nodeId: string }
  | { kind: 'edge'; x: number; y: number; edgeId: string };

interface Props {
  model: TwinFormScene;
}

/**
 * Graph editor of the twin form: draws the twin nodes, their relationships and (in ontology mode)
 * the ontology layer used as template, and exposes every canvas action through context menus.
 */
export const TwinFormCanvas = ({ model }: Props) => {
  const theme = useTheme2();
  const graphStyles = useStyles2(getGraphStyles);
  const { mode, nodes, edges, templateEdges, showOntologyLayer, selectedNodeId, isRelayouting } = model.useState();
  const [rfInstance, setRfInstance] = useState<ReactFlowInstance | null>(null);
  const [menu, setMenu] = useState<ContextMenuState | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const containerRef = useRef<HTMLDivElement>(null);

  // Nodes added from the sidebar are placed around the center of what the user is looking at
  useEffect(() => {
    if (!rfInstance) {
      return;
    }
    // Computed from the viewport transform and the container size, which do not depend on where
    // the canvas sits on the page
    model.setVisibleCenterProvider(() => {
      const container = containerRef.current;
      if (!container) {
        return undefined;
      }
      const { x, y, zoom } = rfInstance.getViewport();
      return { x: (container.clientWidth / 2 - x) / zoom, y: (container.clientHeight / 2 - y) / zoom };
    });
    return () => model.setVisibleCenterProvider(undefined);
  }, [model, rfInstance]);

  const graphActions = useMemo(
    () => ({
      onExpand: () => {},
      onCollapse: () => {},
      onHide: () => {},
      onEdgeBend: (id: string, bend: Bend | null) => model.setEdgeBend(id, bend),
      collapsible: new Set<string>(),
      getHiddenByPredicate: () => [],
      hiddenPredicates: new Set<string>(),
    }),
    [model]
  );

  const displayNodes = useMemo<Node[]>(() => {
    const labelById = new Map(nodes.map((n) => [n.id, n.data.label || n.data.entityId]));
    return nodes.map((n) => {
      const typeLabels = (n.data.typeNodeIds ?? []).flatMap((id) => labelById.get(id) ?? []);
      const data: TwinNodeDisplayData = typeLabels.length ? { ...n.data, typeLabels } : n.data;
      return {
        ...n,
        data,
        selected: n.id === selectedNodeId,
        hidden: n.data.kind === TwinNodeKind.ONTOLOGY_TEMPLATE && !showOntologyLayer,
      };
    });
  }, [nodes, selectedNodeId, showOntologyLayer]);

  const displayEdges = useMemo<Edge[]>(() => {
    const drawnTemplates = new Set(nodes.filter((n) => n.data.kind === TwinNodeKind.ONTOLOGY_TEMPLATE).map((n) => n.id));
    // Dotted "instance of" links make visible which ontology node each instance comes from
    const instanceOfEdges: Edge[] = nodes.flatMap((n) =>
      n.data.kind === TwinNodeKind.ONTOLOGY_INSTANCE && drawnTemplates.has(n.data.templateNodeId)
        ? [
            {
              id: `instance-of-${n.id}`,
              source: n.id,
              target: n.data.templateNodeId,
              type: EdgeType.FLOATING,
              selectable: false,
              deletable: false,
              label: 'instance of',
              data: { isTemplate: true },
              style: { stroke: theme.colors.text.disabled, strokeDasharray: '2,4' },
              labelStyle: { fill: theme.colors.text.disabled, fontStyle: 'italic' },
              markerEnd: { type: MarkerType.Arrow, color: theme.colors.text.disabled, width: 16, height: 16 },
            },
          ]
        : []
    );
    const layer = showOntologyLayer ? [...templateEdges, ...instanceOfEdges] : [];
    // Types are node data, drawn with the same dotted style as "instance of" (display only)
    const typeEdges: Edge[] = nodes.flatMap((n) =>
      (n.data.typeNodeIds ?? []).map((typeNodeId) => ({
        id: `type-of-${n.id}-${typeNodeId}`,
        source: n.id,
        target: typeNodeId,
        type: EdgeType.FLOATING,
        selectable: false,
        deletable: false,
        label: '@type',
        data: { isTemplate: true },
        style: { stroke: theme.colors.text.disabled, strokeDasharray: '2,4' },
        labelStyle: { fill: theme.colors.text.disabled, fontStyle: 'italic' },
        markerEnd: { type: MarkerType.Arrow, color: theme.colors.text.disabled, width: 16, height: 16 },
      }))
    );
    return [...toDisplayEdges(edges.map((e) => ({ ...e, type: EdgeType.FLOATING }))), ...typeEdges, ...layer];
  }, [nodes, edges, templateEdges, showOntologyLayer, theme]);

  // Totals of the twin being built: the ontology layer is a template and is not part of it
  const twinNodeCount = nodes.filter((n) => n.data.kind !== TwinNodeKind.ONTOLOGY_TEMPLATE).length;
  const twinEdgeCount = edges.length + nodes.reduce((count, n) => count + (n.data.typeNodeIds?.length ?? 0), 0);

  const relayout = async () => {
    await model.relayout();
    rfInstance?.fitView({ duration: 300 });
  };

  const onPaneContextMenu = useCallback(
    (event: React.MouseEvent) => {
      event.preventDefault();
      if (mode !== TwinFormMode.SCRATCH || !rfInstance) {
        return;
      }
      const flowPosition = rfInstance.screenToFlowPosition({ x: event.clientX, y: event.clientY });
      setMenu({ kind: 'pane', x: event.clientX, y: event.clientY, flowPosition });
    },
    [mode, rfInstance]
  );

  const onNodeContextMenu = useCallback((event: React.MouseEvent, node: Node) => {
    event.preventDefault();
    setMenu({ kind: 'node', x: event.clientX, y: event.clientY, nodeId: node.id });
  }, []);

  const onEdgeContextMenu = useCallback(
    (event: React.MouseEvent, edge: Edge) => {
      event.preventDefault();
      // Ontology and "instance of" edges are display-only
      if (model.state.edges.some((e) => e.id === edge.id)) {
        setMenu({ kind: 'edge', x: event.clientX, y: event.clientY, edgeId: edge.id });
      }
    },
    [model]
  );

  const runAndClose = (action: () => void) => () => {
    action();
    closeMenu();
  };

  const renderNodeMenu = (node: TwinFlowNode) => {
    const data = node.data;
    if (data.kind === TwinNodeKind.ONTOLOGY_TEMPLATE) {
      const hasInstances = model.hasInstances(node.id);
      return (
        <>
          <Menu.Item label="Create instance" icon="plus" onClick={runAndClose(() => model.openInstanceDraft(node.id))} />
          <Menu.Item label="View details" icon="info-circle" onClick={runAndClose(() => model.selectNode(node.id))} />
          <Menu.Item
            label="Hide from canvas"
            icon="eye-slash"
            disabled={hasInstances}
            description={hasInstances ? 'Remove its instances first' : undefined}
            onClick={runAndClose(() => model.hideTemplate(node.id))}
          />
        </>
      );
    }
    const addableLinks = data.kind === TwinNodeKind.EXISTING_THING ? model.getAddableLinks(node.id).length : 0;
    const typeCandidates = mode === TwinFormMode.SCRATCH ? model.getTypeCandidates(node.id) : [];
    const typeNodeIds = new Set(data.typeNodeIds ?? []);
    return (
      <>
        <Menu.Item
          label={data.kind === TwinNodeKind.EXISTING_THING ? 'View details' : 'Edit'}
          icon={data.kind === TwinNodeKind.EXISTING_THING ? 'info-circle' : 'pen'}
          onClick={runAndClose(() => model.selectNode(node.id))}
        />
        <Menu.Item label="Add relationship..." icon="link" onClick={runAndClose(() => model.openRelationFrom(node.id))} />
        {mode === TwinFormMode.SCRATCH && (
          <Menu.Item
            label={typeNodeIds.size ? `Types (${typeNodeIds.size})` : 'Types'}
            icon="tag-alt"
            disabled={typeCandidates.length === 0}
            description={typeCandidates.length === 0 ? 'Add other nodes to use them as types' : undefined}
            childItems={typeCandidates.map((candidate) => (
              <Menu.Item
                key={candidate.id}
                label={candidate.data.label || candidate.data.entityId}
                description={candidate.data.label ? candidate.data.entityId : undefined}
                icon={typeNodeIds.has(candidate.id) ? 'check' : undefined}
                active={typeNodeIds.has(candidate.id)}
                onClick={runAndClose(() => model.toggleNodeType(node.id, candidate.id))}
              />
            ))}
          />
        )}
        {addableLinks > 0 && (
          <Menu.Item
            label={`Add related Things (${addableLinks})`}
            icon="sitemap"
            onClick={runAndClose(() => model.addRelatedThings(node.id))}
          />
        )}
        <Menu.Item label="Remove from twin" icon="trash-alt" destructive onClick={runAndClose(() => model.removeNode(node.id))} />
      </>
    );
  };

  const renderEdgeMenu = (edge: TwinFlowEdge) => {
    const data = edge.data;
    // Links stored in registered Things can only be excluded from this twin, never changed here
    const isEditable = model.isEditableEdge(edge);
    return (
      <>
        {isEditable && (
          <Menu.Item label="Edit relationship" icon="pen" onClick={runAndClose(() => model.openEditRelation(edge.id))} />
        )}
        {!data?.isAuto && !data?.isBidirectional && (
          <Menu.Item label="Reverse direction" icon="exchange-alt" onClick={runAndClose(() => model.reverseEdge(edge.id))} />
        )}
        <Menu.Item
          label={data?.disabled ? 'Enable relationship' : 'Disable relationship'}
          icon={data?.disabled ? 'eye' : 'eye-slash'}
          description={data?.disabled ? undefined : 'Kept on the canvas but excluded from the JSON-LD'}
          onClick={runAndClose(() => model.toggleEdgeDisabled(edge.id))}
        />
        {isEditable && (
          <Menu.Item
            label={data?.isAuto ? 'Delete link' : 'Delete relationship'}
            icon="trash-alt"
            destructive
            onClick={runAndClose(() => model.deleteEdge(edge.id))}
          />
        )}
      </>
    );
  };

  const renderMenuContent = () => {
    if (!menu) {
      return null;
    }
    if (menu.kind === 'pane') {
      return (
        <>
          <Menu.Item label="Add new Thing here" icon="plus" onClick={runAndClose(() => model.addNewThing(menu.flowPosition))} />
          <Menu.Item label="Add context node here" icon="plus-circle" onClick={runAndClose(() => model.addContextNode(menu.flowPosition))} />
        </>
      );
    }
    if (menu.kind === 'node') {
      const node = nodes.find((n) => n.id === menu.nodeId);
      return node ? renderNodeMenu(node) : null;
    }
    const edge = edges.find((e) => e.id === menu.edgeId);
    return edge ? renderEdgeMenu(edge) : null;
  };

  return (
    <GraphActionsContext.Provider value={graphActions}>
      <div ref={containerRef} style={{ position: 'relative', width: '100%', height: '100%' }} onClick={closeMenu}>
        <ReactFlow
          nodes={displayNodes}
          edges={displayEdges}
          nodeTypes={twinFormNodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={model.onNodesChange}
          onEdgesChange={model.onEdgesChange}
          onConnect={model.onConnect}
          onConnectStart={model.onConnectStart}
          onConnectEnd={model.onConnectEnd}
          connectionLineType={ConnectionLineType.Straight}
          onNodeClick={(_event, node) => model.selectNode(node.id)}
          onPaneClick={() => {
            model.selectNode(undefined);
            closeMenu();
          }}
          onMoveStart={closeMenu}
          onInit={setRfInstance}
          onNodeContextMenu={onNodeContextMenu}
          onEdgeContextMenu={onEdgeContextMenu}
          onPaneContextMenu={onPaneContextMenu}
          deleteKeyCode={null}
          minZoom={0.1}
          maxZoom={1.5}
          fitView
        >
          <GraphBackground />
          <Controls position="top-left">
            <ControlButton onClick={relayout} disabled={isRelayouting || nodes.length === 0} title="Relayout">
              <Icon name="sitemap" />
            </ControlButton>
          </Controls>
        </ReactFlow>

        {twinNodeCount > 0 && (
          <div className={graphStyles.controls}>
            <span className={graphStyles.nodeCount}>
              {twinNodeCount} {twinNodeCount === 1 ? 'node' : 'nodes'} · {twinEdgeCount} {twinEdgeCount === 1 ? 'edge' : 'edges'}
            </span>
          </div>
        )}

        {menu && (
          <div
            style={{ position: 'fixed', top: menu.y, left: menu.x, zIndex: theme.zIndex.dropdown, boxShadow: theme.shadows.z3 }}
            onClick={(event) => event.stopPropagation()}
          >
            <Menu>{renderMenuContent()}</Menu>
          </div>
        )}
      </div>
    </GraphActionsContext.Provider>
  );
};
