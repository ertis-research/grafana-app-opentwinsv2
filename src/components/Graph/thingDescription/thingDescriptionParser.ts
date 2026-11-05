import { Node, Edge, MarkerType } from 'reactflow';
import { WoTThing } from 'types/wot.types';
import { ThingDescriptionNodeType } from './nodeTypes';
import { EdgeType } from '../core/edges/edgeTypes';
import type { EdgeBadge } from '../core/edges/FloatingEdge';
import { ThingNodeData } from './ThingNode';
import { EventNodeData } from './EventNode';

/** A Thing whose Thing Description has been fetched, with its current property values when available. */
export interface LoadedThing {
    description: WoTThing;
    state?: Record<string, any>;
}

const LINK_COLOR = '#50b318';
const SUBSCRIPTION_COLOR = '#ff9830';
/** Subscriptions no rule reacts to: the events arrive but the Thing does nothing with them. */
const UNHANDLED_SUBSCRIPTION_COLOR = '#d93232';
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

const isEventNameVar = (value: unknown) =>
    typeof value === 'object' && value !== null && (value as Record<string, unknown>).var === 'eventName';

/**
 * Events some rule of the Thing reacts to: those its `otv2:if` compares `eventName` with, at any depth
 * and in either order (so advanced JSONLogic rules count too), including `{"in": [eventName, [...]]}`.
 */
export function eventsHandledByRules(thing: WoTThing): Set<string> {
    const events = new Set<string>();
    const visit = (logic: unknown): void => {
        if (Array.isArray(logic)) {
            logic.forEach(visit);
            return;
        }
        if (typeof logic !== 'object' || logic === null) {
            return;
        }
        Object.entries(logic).forEach(([operator, args]) => {
            if ((operator === '==' || operator === '===') && Array.isArray(args) && args.length === 2) {
                const [left, right] = args;
                if (isEventNameVar(left) && typeof right === 'string') {
                    events.add(right);
                }
                if (isEventNameVar(right) && typeof left === 'string') {
                    events.add(left);
                }
            }
            if (operator === 'in' && Array.isArray(args) && isEventNameVar(args[0]) && Array.isArray(args[1])) {
                args[1].filter((event): event is string => typeof event === 'string').forEach((event) => events.add(event));
            }
            visit(args);
        });
    };
    Object.values(thing['otv2:rules'] ?? {}).forEach((rule: any) => visit(rule?.['otv2:if']));
    return events;
}

/** Data of a `subscribesTo` edge, so the graph can offer to unsubscribe or add a rule for it. */
export interface SubscriptionEdgeData {
    subscription: {
        subscriberKey: string;
        eventName: string;
        /** Emitter as written in `otv2:source`; absent for a global subscription (any emitter). */
        source?: string;
        autoEmitState: boolean;
    };
    /** Whether a rule of the subscriber reacts to the event. */
    hasRule: boolean;
}

export interface ThingGraphOptions {
    /** Subscriptions of the root not saved yet, as `event|source` keys. */
    pendingSubscriptions?: ReadonlySet<string>;
}

/**
 * Builds the decentralized WoT graph around a Thing: the root Thing with its properties, actions and
 * events, plus every Thing reached through its links or its `otv2:subscribedEvents`. Reached Things
 * whose description is in `expandedThings` (keyed by {@link thingKeyFromReference}) are drawn in full
 * and their own references are followed too; the rest are drawn collapsed so they can be expanded on demand.
 *
 * Nodes are left at the origin: the graph is laid out once React Flow has measured them.
 */
export function buildThingGraph(
    root: LoadedThing,
    expandedThings: Record<string, LoadedThing>,
    { pendingSubscriptions = new Set() }: ThingGraphOptions = {}
): { nodes: Node[]; edges: Edge[] } {
    const nodes = new Map<string, Node>();
    const edges = new Map<string, Edge>();
    const rootKey = thingKeyFromReference(root.description.id || 'main-thing');
    const loadedThings: Record<string, LoadedThing> = { ...expandedThings, [rootKey]: root };

    const addEdge = (edge: Edge) => {
        if (edge.source !== edge.target && !edges.has(edge.id)) {
            edges.set(edge.id, { ...edge, type: EdgeType.FLOATING });
        }
    };

    // Id to write in `otv2:source` for each Thing: its `id` once loaded, the reference while collapsed
    const thingIdByKey = new Map<string, string>([[rootKey, root.description.id || rootKey]]);

    const addEventNode = (thingKey: string, eventName: string, definition?: Record<string, any>) => {
        const id = eventNodeId(thingKey, eventName);
        // The owner's definition wins over the bare node created by a subscriber that reached it first
        if (!nodes.has(id) || definition) {
            const data: EventNodeData = {
                label: eventName,
                types: typesOf(definition),
                description: definition?.description,
                dataType: definition?.data?.type,
                ownerThingId: thingIdByKey.get(thingKey),
                isOwnedByRoot: thingKey === rootKey,
                rootListens: false,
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
        if (!thingIdByKey.has(thingKey)) {
            thingIdByKey.set(thingKey, loadedThings[thingKey]?.description.id || reference.trim());
        }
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

    const subscriptionsToDraw: Array<{ subscriberKey: string; eventName: string; emitters: Array<{ key: string; source: string }>; autoEmitState: boolean }> = [];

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
            subscriptionsToDraw.push({
                subscriberKey: thingKey,
                eventName: subscription['otv2:event'] || `SubEvent_${index}`,
                // The services declare it as a list, but a single id is tolerated too
                emitters: (Array.isArray(sources) ? sources : sources ? [sources] : []).map((source: string) => ({ key: reach(source), source })),
                autoEmitState: !!subscription['otv2:autoEmitState'],
            });
        });
    }

    // Resolved once every reachable Thing is loaded: an event without `otv2:source` is global, so its
    // emitters are the Things of the graph that declare it
    subscriptionsToDraw.forEach(({ subscriberKey, eventName, emitters, autoEmitState }) => {
        const subscriberId = thingNodeId(subscriberKey);
        const hasRule = eventsHandledByRules(loadedThings[subscriberKey].description).has(eventName);
        const targets: Array<{ eventId: string; source?: string }> = emitters.length === 0
            ? [...visited]
                .filter((key) => key !== subscriberKey && loadedThings[key].description.events?.[eventName])
                .map((key) => ({ eventId: addEventNode(key, eventName) }))
            : emitters.map(({ key, source }) => ({ eventId: addEventNode(key, eventName), source }));
        if (targets.length === 0) {
            // No known emitter: the event hangs from its subscriber alone
            const eventId = `${subscriberId}#subscription:${eventName}`;
            const eventData: EventNodeData = { label: eventName, types: [], isOwnedByRoot: false, rootListens: false };
            nodes.set(eventId, { id: eventId, type: ThingDescriptionNodeType.EVENT, position: ORIGIN, data: eventData });
            targets.push({ eventId });
        }

        targets.forEach(({ eventId, source }) => {
            if (subscriberKey === rootKey) {
                const eventNode = nodes.get(eventId)!;
                nodes.set(eventId, { ...eventNode, data: { ...eventNode.data, rootListens: true } });
            }
            const isPending = subscriberKey === rootKey && source !== undefined && pendingSubscriptions.has(`${eventName}|${source}`);
            const color = hasRule ? SUBSCRIPTION_COLOR : UNHANDLED_SUBSCRIPTION_COLOR;
            // Icons instead of a text label: the color and animation already tell it is a subscription
            const badges: EdgeBadge[] = [
                { icon: 'rss', tooltip: `Subscribes to ${eventName}` },
                ...(hasRule ? [] : [{ icon: 'exclamation-triangle' as const, tone: 'error' as const, tooltip: 'No rule reacts to this event yet: right-click to add one.' }]),
                // Auto-emitted subscriptions take the fast path: the subscriber state is emitted with every event
                ...(autoEmitState ? [{ icon: 'bolt' as const, tooltip: 'The Thing emits its state with every event received.' }] : []),
                ...(isPending ? [{ icon: 'pen' as const, tooltip: 'Not saved yet.' }] : []),
            ];
            const data: SubscriptionEdgeData & { badges: EdgeBadge[] } = { subscription: { subscriberKey, eventName, source, autoEmitState }, hasRule, badges };
            addEdge({
                id: `${subscriberId}->${eventId}|subscribesTo`,
                source: subscriberId,
                target: eventId,
                animated: true,
                markerEnd: { type: MarkerType.ArrowClosed, color },
                style: { stroke: color, strokeWidth: 2, ...(hasRule ? {} : { strokeDasharray: '6 4' }) },
                data,
            });
        });
    });

    return { nodes: [...nodes.values()], edges: [...edges.values()] };
}
