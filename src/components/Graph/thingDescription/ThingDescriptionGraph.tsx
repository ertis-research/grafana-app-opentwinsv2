import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ControlButton, Edge, Node, Panel, ReactFlowInstance, useEdgesState, useNodesState } from 'reactflow';
import { Icon, Menu, useTheme2 } from '@grafana/ui';

import { GraphCanvas } from '../core/GraphCanvas';
import { EdgeBendContext } from '../core/EdgeBendContext';
import { Bend, withoutBend } from '../core/edges/edgeGeometry';
import { toDisplayEdges } from '../core/edges/edgeRouting';
import { animateNodePositions, applyElkLayout } from '../core/layout';
import { ThingDescriptionNodeType, thingDescriptionNodeTypes } from './nodeTypes';
import { buildThingGraph, LoadedThing, SubscriptionEdgeData, thingKeyFromReference, thingNodeId } from './thingDescriptionParser';
import { canSubscribeRootTo, EventNodeData } from './EventNode';
import { ThingGraphActions, ThingGraphActionsContext } from './ThingNode';
import { StateWrapper, thingService } from 'services/thingService';
import { WoTThing } from 'types/wot.types';

/** Edits the subscriptions and rules of the root Thing from the graph. The caller keeps them as a draft. */
export interface ThingGraphEditing {
  subscribe: (ownerThingId: string, eventName: string) => void;
  /** Without `source`, the whole (global) subscription to the event is removed. */
  unsubscribe: (eventName: string, source?: string) => void;
  addRule: (eventName: string) => void;
  /** Fast path of a subscription: the root emits its state with every event received. */
  setAutoEmitState: (eventName: string, autoEmitState: boolean) => void;
  /** Opens the form to subscribe to any event (e.g. of a Thing that is not in the graph). */
  createSubscription: () => void;
  /** Subscriptions not saved yet, as `event|source` keys. */
  pendingSubscriptions: ReadonlySet<string>;
}

interface ThingDescriptionGraphProps {
  thing: WoTThing;
  thingState: StateWrapper;
  /** Opens the page of another Thing of the graph. Without it, linked Things can only be expanded in place. */
  onOpenThing?: (thingId: string) => void;
  /** Makes the subscriptions of the root Thing editable (context menus and subscribe buttons). */
  editing?: ThingGraphEditing;
  /** Shown over the canvas, at the top (e.g. the bar to save the draft). */
  toolbar?: React.ReactNode;
}

type ContextMenuState =
  | { kind: 'pane'; x: number; y: number }
  | { kind: 'subscription'; x: number; y: number; data: SubscriptionEdgeData }
  | { kind: 'event'; x: number; y: number; data: EventNodeData };

/**
 * Graph of a Thing: its properties, actions and events, the Things it links to and the events it
 * subscribes to. Linked Things can be expanded in place to walk the decentralized WoT graph.
 */
export const ThingDescriptionGraph = ({ thing, thingState, onOpenThing, editing, toolbar }: ThingDescriptionGraphProps) => {
  const theme = useTheme2();
  const [expandedThings, setExpandedThings] = useState<Record<string, LoadedThing>>({});
  const [loadingThings, setLoadingThings] = useState<ReadonlySet<string>>(new Set());
  const [thingErrors, setThingErrors] = useState<Record<string, string>>({});
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  // A new object per layout, so the same kind of request still triggers a new fit
  const [fitRequest, setFitRequest] = useState<{ animated: boolean } | null>(null);
  const nodesRef = useRef<Node[]>(nodes);
  const flowInstance = useRef<ReactFlowInstance | null>(null);
  const hasInitialLayout = useRef(false);
  const isLayoutPending = useRef(false);
  // New nodes appear on the Thing that was expanded and slide from there to their place
  const expansionAnchor = useRef<string | null>(null);
  const [menu, setMenu] = useState<ContextMenuState | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const rootKey = thingKeyFromReference(thing.id || 'main-thing');
  const pendingSubscriptions = editing?.pendingSubscriptions;

  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  useEffect(() => {
    const graph = buildThingGraph({ description: thing, state: thingState?.data }, expandedThings, { pendingSubscriptions });
    const previous = new Map(nodesRef.current.map((n) => [n.id, n]));
    const anchor = expansionAnchor.current ? previous.get(thingNodeId(expansionAnchor.current))?.position : undefined;

    // Keep where the user left each node and the size React Flow measured, so only new nodes wait for a layout
    setNodes(
      graph.nodes.map((n) => {
        const kept = previous.get(n.id);
        return kept ? { ...n, position: kept.position, width: kept.width, height: kept.height } : { ...n, position: anchor ?? n.position };
      })
    );
    setEdges((current) => {
      const bends = new Map(current.map((e) => [e.id, e.data?.bend]));
      return graph.edges.map((e) => ({ ...e, data: { ...e.data, bend: bends.get(e.id) } }));
    });
    if (graph.nodes.some((n) => !previous.has(n.id))) {
      isLayoutPending.current = true;
    }
  }, [thing, thingState, expandedThings, pendingSubscriptions, setNodes, setEdges]);

  const relayout = useCallback(
    async (nodesToLayout: Node[], edgesToLayout: Edge[]) => {
      // Left to right: the Thing next to its events and linked Things fits the wide canvas better than a tall column
      const laid = await applyElkLayout(nodesToLayout, edgesToLayout, 'RIGHT');
      const targets = new Map(laid.map((n) => [n.id, n.position]));
      setEdges((current) => current.map(withoutBend));
      if (hasInitialLayout.current) {
        await animateNodePositions(() => nodesRef.current, setNodes, targets);
        setFitRequest({ animated: true });
        return;
      }
      // The first layout is applied at once, instead of sliding out of the origin
      hasInitialLayout.current = true;
      setNodes((current) => current.map((n) => ({ ...n, position: targets.get(n.id) ?? n.position })));
      setFitRequest({ animated: false });
    },
    [setNodes, setEdges]
  );

  // Framed after the commit that carries the new positions: React Flow only knows them from then on
  useEffect(() => {
    if (fitRequest) {
      flowInstance.current?.fitView({ padding: 0.15, duration: fitRequest.animated ? 300 : 0 });
    }
  }, [fitRequest]);

  // ELK needs the real node sizes, so the layout waits until React Flow has measured every node
  useEffect(() => {
    if (isLayoutPending.current && nodes.length > 0 && nodes.every((n) => n.width && n.height)) {
      isLayoutPending.current = false;
      relayout(nodes, edges);
    }
  }, [nodes, edges, relayout]);

  const expandThing = useCallback(async (thingKey: string, thingId: string) => {
    expansionAnchor.current = thingKey;
    setLoadingThings((current) => new Set(current).add(thingKey));
    setThingErrors((current) => {
      const next = { ...current };
      delete next[thingKey];
      return next;
    });
    try {
      const [description, state] = await Promise.all([
        thingService.getThingById(thingId),
        // Property values are a bonus: the Thing is still worth drawing without them
        thingService.getThingStateById(thingId).then((s: StateWrapper) => s?.data).catch(() => undefined),
      ]);
      setExpandedThings((current) => ({ ...current, [thingKey]: { description, state } }));
    } catch (error) {
      console.error(`Error expanding Thing ${thingId}:`, error);
      setThingErrors((current) => ({
        ...current,
        [thingKey]: `Could not load "${thingId}". The link may point to an external resource or to a Thing that is not registered.`,
      }));
    } finally {
      setLoadingThings((current) => {
        const next = new Set(current);
        next.delete(thingKey);
        return next;
      });
    }
  }, []);

  const collapseThing = useCallback((thingKey: string) => {
    setExpandedThings((current) => {
      const next = { ...current };
      delete next[thingKey];
      return next;
    });
  }, []);

  const subscribeToEvent = editing?.subscribe;
  const actions: ThingGraphActions = useMemo(
    () => ({ expandThing, collapseThing, openThing: onOpenThing, loadingThings, thingErrors, subscribeToEvent }),
    [expandThing, collapseThing, onOpenThing, loadingThings, thingErrors, subscribeToEvent]
  );

  // Only the subscriptions of the root Thing are editable here: the others belong to other pages
  const onEdgeContextMenu = useCallback(
    (event: React.MouseEvent, edge: Edge) => {
      const data = edge.data as SubscriptionEdgeData | undefined;
      if (editing && data?.subscription?.subscriberKey === rootKey) {
        event.preventDefault();
        setMenu({ kind: 'subscription', x: event.clientX, y: event.clientY, data });
      }
    },
    [editing, rootKey]
  );

  const onNodeContextMenu = useCallback(
    (event: React.MouseEvent, node: Node) => {
      const data = node.data as EventNodeData;
      if (editing && node.type === ThingDescriptionNodeType.EVENT && (canSubscribeRootTo(data) || data.rootListens)) {
        event.preventDefault();
        setMenu({ kind: 'event', x: event.clientX, y: event.clientY, data });
      }
    },
    [editing]
  );

  const onPaneContextMenu = useCallback(
    (event: React.MouseEvent) => {
      if (editing) {
        event.preventDefault();
        setMenu({ kind: 'pane', x: event.clientX, y: event.clientY });
      }
    },
    [editing]
  );

  const runAndClose = (action: () => void) => () => {
    action();
    closeMenu();
  };

  const renderMenuItems = () => {
    if (!menu || !editing) {
      return null;
    }
    if (menu.kind === 'pane') {
      return <Menu.Item label="New subscription..." icon="rss" onClick={runAndClose(editing.createSubscription)} />;
    }
    if (menu.kind === 'subscription') {
      const { eventName, source, autoEmitState } = menu.data.subscription;
      return (
        <>
          <Menu.Item label={`Add rule for ${eventName}`} icon="code-branch" onClick={runAndClose(() => editing.addRule(eventName))} />
          <Menu.Item
            label={autoEmitState ? 'Turn off auto-emit state' : 'Turn on auto-emit state'}
            description={
              autoEmitState
                ? 'Stop emitting this Thing\'s state with every event received'
                : 'Emit this Thing\'s state with every event received'
            }
            icon="bolt"
            onClick={runAndClose(() => editing.setAutoEmitState(eventName, !autoEmitState))}
          />
          <Menu.Item
            label={source === undefined ? 'Unsubscribe (any emitter)' : 'Unsubscribe'}
            icon="trash-alt"
            destructive
            onClick={runAndClose(() => editing.unsubscribe(eventName, source))}
          />
        </>
      );
    }
    const data = menu.data;
    return canSubscribeRootTo(data) ? (
      <Menu.Item
        label={`Subscribe ${thing.title || 'this Thing'} to this event`}
        icon="rss"
        onClick={runAndClose(() => editing.subscribe(data.ownerThingId, data.label))}
      />
    ) : (
      <Menu.Item label={`Add rule for ${data.label}`} icon="code-branch" onClick={runAndClose(() => editing.addRule(data.label))} />
    );
  };

  // Same edge drawing as the other graphs: parallel edges in lanes, reverse pairs merged
  const displayEdges = useMemo(() => toDisplayEdges(edges), [edges]);
  const setEdgeBend = useCallback(
    (edgeId: string, bend: Bend | null) =>
      setEdges((current) => current.map((e) => (e.id === edgeId ? { ...e, data: { ...e.data, bend: bend ?? undefined } } : e))),
    [setEdges]
  );

  return (
    <ThingGraphActionsContext.Provider value={actions}>
      <EdgeBendContext.Provider value={setEdgeBend}>
        <div style={{ position: 'relative', width: '100%', height: '100%' }} onClick={closeMenu}>
          <GraphCanvas
            nodes={nodes}
            edges={displayEdges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            nodeTypes={thingDescriptionNodeTypes}
            onInit={(instance) => (flowInstance.current = instance)}
            onEdgeContextMenu={onEdgeContextMenu}
            onNodeContextMenu={onNodeContextMenu}
            onPaneContextMenu={onPaneContextMenu}
            onPaneClick={closeMenu}
            onMoveStart={closeMenu}
            controls={
              <ControlButton onClick={() => relayout(nodes, edges)} disabled={nodes.length === 0} title="Relayout">
                <Icon name="sitemap" />
              </ControlButton>
            }
          >
            {toolbar && <Panel position="top-center">{toolbar}</Panel>}
          </GraphCanvas>

          {menu && (
            <div
              style={{ position: 'fixed', top: menu.y, left: menu.x, zIndex: theme.zIndex.dropdown, boxShadow: theme.shadows.z3 }}
              onClick={(event) => event.stopPropagation()}
            >
              <Menu>{renderMenuItems()}</Menu>
            </div>
          )}
        </div>
      </EdgeBendContext.Provider>
    </ThingGraphActionsContext.Provider>
  );
};
