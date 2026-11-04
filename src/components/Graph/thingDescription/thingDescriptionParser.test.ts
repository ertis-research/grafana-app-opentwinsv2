import { buildThingGraph, LoadedThing, thingKeyFromReference } from './thingDescriptionParser';
import { WoTThing } from 'types/wot.types';

const loaded = (description: Partial<WoTThing> & { id: string }): LoadedThing => ({
  description: { title: description.id, ...description } as WoTThing,
});

const nodeIds = (graph: ReturnType<typeof buildThingGraph>) => graph.nodes.map((n) => n.id).sort();

describe('thingKeyFromReference', () => {
  it('uses the last path segment, so full URIs and ids reference the same Thing', () => {
    expect(thingKeyFromReference('http://host/things/urn:dev:tank-1')).toBe('urn:dev:tank-1');
    expect(thingKeyFromReference(' urn:dev:tank-1 ')).toBe('urn:dev:tank-1');
  });
});

describe('buildThingGraph', () => {
  const pump = loaded({
    id: 'urn:pump',
    '@type': 'saref:Pump',
    events: { started: {} },
    actions: { start: { input: { type: 'number' } } },
    links: [{ href: 'urn:tank', rel: 'feeds' }],
  });

  it('draws linked Things collapsed until they are expanded', () => {
    const graph = buildThingGraph(pump, {});
    const tank = graph.nodes.find((n) => n.id === 'thing:urn:tank');

    expect(nodeIds(graph)).toEqual(['thing:urn:pump', 'thing:urn:pump#event:started', 'thing:urn:tank']);
    expect(tank?.data).toMatchObject({ isExpanded: false, isRoot: false, thingId: 'urn:tank' });
    expect(graph.nodes[0].data).toMatchObject({ isRoot: true, isExpanded: true, types: ['saref:Pump'], actions: { start: expect.any(Object) } });
    expect(graph.edges.find((e) => e.label === 'feeds')).toMatchObject({ source: 'thing:urn:pump', target: 'thing:urn:tank' });
  });

  it('follows the references of expanded Things, but only while they are reachable from the root', () => {
    const tank = loaded({ id: 'urn:tank', links: [{ href: 'urn:valve', rel: 'drainsTo' }] });
    const valve = loaded({ id: 'urn:valve' });

    expect(nodeIds(buildThingGraph(pump, { 'urn:tank': tank }))).toContain('thing:urn:valve');
    // Valve stays cached but its only path (tank) is collapsed
    expect(nodeIds(buildThingGraph(pump, { 'urn:valve': valve }))).not.toContain('thing:urn:valve');
  });

  it('points subscriptions to the event node of the emitting Thing', () => {
    const tank = loaded({
      id: 'urn:tank',
      'otv2:subscribedEvents': [{ 'otv2:event': 'started', 'otv2:source': ['urn:pump'], 'otv2:autoEmitState': true }],
    });

    const graph = buildThingGraph(pump, { 'urn:tank': tank });
    const subscription = graph.edges.find((e) => String(e.label).startsWith('subscribesTo'));

    expect(subscription).toMatchObject({ source: 'thing:urn:tank', target: 'thing:urn:pump#event:started', label: 'subscribesTo (autoEmitState)' });
    expect(graph.nodes.filter((n) => n.id.endsWith('#event:started'))).toHaveLength(1);
  });

  it('links a subscription without source to the Things of the graph that declare the event', () => {
    const tank = loaded({ id: 'urn:tank', 'otv2:subscribedEvents': [{ 'otv2:event': 'started' }] });

    const graph = buildThingGraph(pump, { 'urn:tank': tank });

    expect(graph.edges.find((e) => e.label === 'subscribesTo')).toMatchObject({ source: 'thing:urn:tank', target: 'thing:urn:pump#event:started' });
    expect(nodeIds(graph).some((id) => id.includes('#subscription:'))).toBe(false);
  });

  it('adds the emitter of a subscribed event collapsed when it is not loaded', () => {
    const subscriber = loaded({ id: 'urn:alarm', 'otv2:subscribedEvents': [{ 'otv2:event': 'overheated', 'otv2:source': ['urn:boiler'] }] });

    const graph = buildThingGraph(subscriber, {});

    expect(nodeIds(graph)).toEqual(['thing:urn:alarm', 'thing:urn:boiler', 'thing:urn:boiler#event:overheated']);
    expect(graph.edges.map((e) => e.label).sort()).toEqual(['hasEvent', 'subscribesTo']);
  });
});
