import { Node, Edge, MarkerType } from 'reactflow'; // or '@xyflow/react'
import { WoTThing } from 'types/wot.types';
import { ThingDescriptionNodeType } from './nodeTypes';
import { EdgeType } from '../core/edges/edgeTypes';

/**
 * Generates React Flow elements where the central Thing acts as a UML class
 * holding its properties inside, while linking to events and relations.
 */
export function parseThingDescription(thing: WoTThing, thingState: Record<string, any>): { nodes: Node[], edges: Edge[] } {
    const nodes: Node[] = [];
    const edges: Edge[] = [];
    
    const nodeIds = new Set<string>();
    const edgeIds = new Set<string>();
    const addNode = (node: Node) => { if (!nodeIds.has(node.id)) { nodeIds.add(node.id); nodes.push(node); } };
    const addEdge = (edge: Edge) => { if (!edgeIds.has(edge.id)) { edgeIds.add(edge.id); edges.push({ ...edge, type: EdgeType.FLOATING }); } };

    const mainNodeId = thing.id || 'main-thing';

    // 1. Create the Central Node (UML Style)
    addNode({
        id: mainNodeId,
        type: ThingDescriptionNodeType.THING, // We will map this type to a custom React component
        position: { x: 400, y: 100 },
        data: {
            label: thing.title || 'Unknown Thing',
            thingId: thing.id || 'unknown-thing',
            description: thing.description,
            properties: thing.properties || {},
            state: thingState || {},
            isExternal: false
        }
    });

    let currentY = 100; // Counter to stack the connected nodes vertically

    // 2. Edges to its own Events
    if (thing.events) {
        Object.entries(thing.events).forEach(([eventName, eventDef]) => {
            const eventNodeId = `evt_${eventName}`;

            addNode({
                id: eventNodeId,
                type: ThingDescriptionNodeType.EVENT, // Standard node
                position: { x: 800, y: currentY },
                data: { label: `${eventName}` },
            });

            addEdge({
                id: `edge_evt_${eventName}`,
                source: mainNodeId,
                target: eventNodeId,
                label: 'hasEvent',
                markerEnd: { type: MarkerType.ArrowClosed }
            });

            currentY += 80;
        });
    }

    if (thing.links) {
        thing.links.forEach((link, index) => {
            console.log('Processing link:', link);
            if (link['href'] && link['rel']) {
                const thingName = link['href'].split('/').pop() || `LinkedThing_${index}`;
                console.log(thingName);
                const subNodeId = `sub_${thingName}`;
                const linkName = link['rel'];

                addNode({
                    id: subNodeId,
                    type: ThingDescriptionNodeType.THING, // Standard node
                    position: { x: 800, y: currentY },
                    data: { label: `${thingName}`, thingId: thingName, properties: {}, isExternal: true },
                });

                addEdge({
                    id: `edge_evt_${subNodeId}_${linkName}`,
                    source: mainNodeId,
                    target: subNodeId,
                    label: linkName,
                    markerEnd: { type: MarkerType.ArrowClosed, color: '#50b318' },
                    style: { stroke: '#50b318', strokeWidth: 2 },
                });

                currentY += 80;
            }
        });
    }

    // 3. Edges to Subscribed Events and their Relations (Source Things)
    if (thing['otv2:subscribedEvents'] && Array.isArray(thing['otv2:subscribedEvents'])) {
        thing['otv2:subscribedEvents'].forEach((subEvent, index) => {
            const eventName = subEvent['otv2:event'] || `SubEvent_${index}`;
            const subNodeId = `evt_${eventName}`;

            // Node for the Subscribed Event
            addNode({
                id: subNodeId,
                type: ThingDescriptionNodeType.EVENT,
                position: { x: 800, y: currentY },
                data: { label: `${eventName}` }
            });

            // Edge from Main Thing to Subscribed Event
            addEdge({
                id: `edge_sub_${index}`,
                source: mainNodeId,
                target: subNodeId,
                label: 'subscribesTo',
                animated: true, // Make subscriptions visually distinct
                markerEnd: { type: MarkerType.ArrowClosed }
            });

            // 4. Relations: If the subscribed event is linked to an external Thing
            if (subEvent['otv2:source']) {
                const sourceId = subEvent['otv2:source'];
                const sourceNodeId = `sub_${sourceId}`;

                // Create the External Thing node (if not already created by another event)
                if (!nodes.find(n => n.id === sourceNodeId)) {
                    addNode({
                        id: sourceNodeId,
                        type: ThingDescriptionNodeType.THING, //CAMBIA ESTO POR EL THING
                        position: { x: 1200, y: currentY },
                        data: {
                            label: sourceId,
                            thingId: sourceId,
                            description: thing.description,
                            properties: {},
                            isExternal: true
                        },
                    });
                }

                // Edge from Subscribed Event to External Source Thing
                addEdge({
                    id: `edge_source_${index}`,
                    source: subNodeId,
                    target: sourceNodeId,
                    label: 'source',
                    style: { stroke: '#ff9830', strokeWidth: 2 },
                    markerEnd: { type: MarkerType.ArrowClosed, color: '#ff9830' }
                });
            }

            currentY += 80;
        });
    }

    return { nodes, edges };
}
