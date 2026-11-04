import { Node, Edge, MarkerType } from 'reactflow';
import { WoTThing } from 'types/wot.types';
import { ThingDescriptionNodeType } from './nodeTypes';
import { EdgeType } from '../core/edges/edgeTypes';
import { ThingNodeData } from './ThingNode';
import { EventNodeData } from './EventNode';

/** A Thing whose Thing Description has been fetched, with its current property values when available. */
export interface LoadedThing {
    description: WoTThing;
    state?: Record<string, any>;
}

const LINK_COLOR = '#50b318';
const SUBSCRIPTION_COLOR = '#ff9830';
const ORIGIN = { x: 0, y: 0 };

/** Links and subscriptions may reference a Thing by its full URI or only by its id (the last path segment). */
export const thingKeyFromReference = (reference: string): string => {
    const trimmed = reference.trim();
    return trimmed.split('/').pop() || trimmed;
};

export const thingNodeId = (thingKey: string) => `thing:${thingKey}`;
const eventNodeId = (thingKey: string, eventName: string) => `${thingNodeId(thingKey)}#event:${eventName}`;

const typesOf = (definition: { '@type'?: string | string[] } | undefined): string[] => {
    const types = definition?.['@type'];
    return types === undefined ? [] : Array.isArray(types) ? types : [types];
};

/**
 * Builds the decentralized WoT graph around a Thing: the root Thing with its properties, actions and
 * events, plus every Thing reached through its links or its `otv2:subscribedEvents`. Reached Things
 * whose description is in `expandedThings` (keyed by {@link thingKeyFromReference}) are drawn in full
 * and their own references are followed too; the rest are drawn collapsed so they can be expanded on demand.
 *
 * Nodes are left at the origin: the graph is laid out once React Flow has measured them.
 */
export function buildThingGraph(root: LoadedThing, expandedThings: Record<string, LoadedThing>): { nodes: Node[]; edges: Edge[] } {
    const nodes = new Map<string, Node>();
    const edges = new Map<string, Edge>();
    const rootKey = thingKeyFromReference(root.description.id || 'main-thing');
    const loadedThings: Record<string, LoadedThing> = { ...expandedThings, [rootKey]: root };

    const addEdge = (edge: Edge) => {
        if (edge.source !== edge.target && !edges.has(edge.id)) {
            edges.set(edge.id, { ...edge, type: EdgeType.FLOATING });
        }
    };

    const addEventNode = (thingKey: string, eventName: string, definition?: Record<string, any>) => {
        const id = eventNodeId(thingKey, eventName);
        // The owner's definition wins over the bare node created by a subscriber that reached it first
        if (!nodes.has(id) || definition) {
            const data: EventNodeData = {
                label: eventName,
                types: typesOf(definition),
                description: definition?.description,
                dataType: definition?.data?.type,
            };
            nodes.set(id, { id, type: ThingDescriptionNodeType.EVENT, position: ORIGIN, data });
        }
        addEdge({ id: `${thingNodeId(thingKey)}->${id}|hasEvent`, source: thingNodeId(thingKey), target: id, label: 'hasEvent', markerEnd: { type: MarkerType.ArrowClosed } });
        return id;
    };

    // Breadth-first from the root, so only expanded Things still reachable from it are drawn
    const visited = new Set([rootKey]);
    const queue = [rootKey];
    const reach = (reference: string): string => {
        const thingKey = thingKeyFromReference(reference);
        if (loadedThings[thingKey]) {
            if (!visited.has(thingKey)) {
                visited.add(thingKey);
                queue.push(thingKey);
            }
        } else if (!nodes.has(thingNodeId(thingKey))) {
            const data: ThingNodeData = {
                label: thingKey, thingId: reference.trim(), thingKey, types: [], properties: {}, actions: {}, isRoot: false, isExpanded: false,
            };
            nodes.set(thingNodeId(thingKey), { id: thingNodeId(thingKey), type: ThingDescriptionNodeType.THING, position: ORIGIN, data });
        }
        return thingKey;
    };

    const pendingSubscriptions: Array<{ subscriberKey: string; eventName: string; emitterKeys: string[]; autoEmitState: boolean }> = [];

    while (queue.length > 0) {
        const thingKey = queue.shift()!;
        const { description: thing, state } = loadedThings[thingKey];
        const sourceId = thingNodeId(thingKey);

        const data: ThingNodeData = {
            label: thing.title || thingKey,
            thingId: thing.id || thingKey,
            thingKey,
            description: thing.description,
            types: typesOf(thing),
            properties: thing.properties ?? {},
            actions: thing.actions ?? {},
            state: state ?? {},
            isRoot: thingKey === rootKey,
            isExpanded: true,
        };
        nodes.set(sourceId, { id: sourceId, type: ThingDescriptionNodeType.THING, position: ORIGIN, data });

        Object.entries(thing.events ?? {}).forEach(([eventName, definition]) => addEventNode(thingKey, eventName, definition as Record<string, any>));

        (thing.links ?? []).forEach((link) => {
            if (!link?.href) {
                return;
            }
            const targetId = thingNodeId(reach(link.href));
            const rel = link.rel || 'link';
            addEdge({
                id: `${sourceId}->${targetId}|link:${rel}`,
                source: sourceId,
                target: targetId,
                label: rel,
                markerEnd: { type: MarkerType.ArrowClosed, color: LINK_COLOR },
                style: { stroke: LINK_COLOR, strokeWidth: 2 },
            });
        });

        // OpenTwins extension: the Thing reacts to events emitted by other Things
        const subscriptions = thing['otv2:subscribedEvents'];
        (Array.isArray(subscriptions) ? subscriptions : []).forEach((subscription, index) => {
            const sources = subscription['otv2:source'];
            pendingSubscriptions.push({
                subscriberKey: thingKey,
                eventName: subscription['otv2:event'] || `SubEvent_${index}`,
                // The services declare it as a list, but a single id is tolerated too
                emitterKeys: (Array.isArray(sources) ? sources : sources ? [sources] : []).map((source: string) => reach(source)),
                autoEmitState: !!subscription['otv2:autoEmitState'],
            });
        });
    }

    // Resolved once every reachable Thing is loaded: an event without `otv2:source` is global, so its
    // emitters are the Things of the graph that declare it
    pendingSubscriptions.forEach(({ subscriberKey, eventName, emitterKeys, autoEmitState }) => {
        const subscriberId = thingNodeId(subscriberKey);
        const declaringKeys = [...visited].filter((key) => key !== subscriberKey && loadedThings[key].description.events?.[eventName]);
        const eventIds = (emitterKeys.length > 0 ? emitterKeys : declaringKeys).map((key) => addEventNode(key, eventName));
        if (eventIds.length === 0) {
            // No known emitter: the event hangs from its subscriber alone
            const eventId = `${subscriberId}#subscription:${eventName}`;
            const eventData: EventNodeData = { label: eventName, types: [] };
            nodes.set(eventId, { id: eventId, type: ThingDescriptionNodeType.EVENT, position: ORIGIN, data: eventData });
            eventIds.push(eventId);
        }

        eventIds.forEach((eventId) =>
            addEdge({
                id: `${subscriberId}->${eventId}|subscribesTo`,
                source: subscriberId,
                target: eventId,
                // Auto-emitted subscriptions take the fast path: the subscriber state is emitted with every event
                label: autoEmitState ? 'subscribesTo (autoEmitState)' : 'subscribesTo',
                animated: true,
                markerEnd: { type: MarkerType.ArrowClosed, color: SUBSCRIPTION_COLOR },
                style: { stroke: SUBSCRIPTION_COLOR, strokeWidth: 2 },
            })
        );
    });

    return { nodes: [...nodes.values()], edges: [...edges.values()] };
}
