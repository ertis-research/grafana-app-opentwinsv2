import { buildThingGraph, eventsHandledByRules, LoadedThing, SubscriptionEdgeData, thingKeyFromReference } from 'components/Graph/thingDescription/thingDescriptionParser';
import { WoTThing } from 'types/wot.types';

const loaded = (description: Partial<WoTThing> & { id: string }): LoadedThing => ({
  description: { title: description.id, ...description } as WoTThing,
});

const subscriptionEdges = (graph: ReturnType<typeof buildThingGraph>) => graph.edges.filter((e) => (e.data as SubscriptionEdgeData)?.subscription);

const badgeIcons = (edge: { data?: any }) => (edge.data?.badges ?? []).map((badge: { icon: string }) => badge.icon);

const ruleFor = (event: string) => ({ 'otv2:if': { '==': [{ var: 'eventName' }, event] }, 'otv2:then': {} });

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
    const [subscription] = subscriptionEdges(graph);

    expect(subscription).toMatchObject({ source: 'thing:urn:tank', target: 'thing:urn:pump#event:started' });
    // Drawn with icons instead of a text label
    expect(subscription.label).toBeUndefined();
    expect(badgeIcons(subscription)).toEqual(['rss', 'exclamation-triangle', 'bolt']);
    expect(subscription.data).toMatchObject({ subscription: { subscriberKey: 'urn:tank', eventName: 'started', source: 'urn:pump' }, hasRule: false });
    expect(graph.nodes.filter((n) => n.id.endsWith('#event:started'))).toHaveLength(1);
  });

  it('links a subscription without source to the Things of the graph that declare the event', () => {
    const tank = loaded({ id: 'urn:tank', 'otv2:subscribedEvents': [{ 'otv2:event': 'started' }] });

    const graph = buildThingGraph(pump, { 'urn:tank': tank });

    const [subscription] = subscriptionEdges(graph);
    expect(subscription).toMatchObject({ source: 'thing:urn:tank', target: 'thing:urn:pump#event:started' });
    // A global subscription has no source to remove: unsubscribing drops it entirely
    expect((subscription.data as SubscriptionEdgeData).subscription.source).toBeUndefined();
    expect(nodeIds(graph).some((id) => id.includes('#subscription:'))).toBe(false);
  });

  it('adds the emitter of a subscribed event collapsed when it is not loaded', () => {
    const subscriber = loaded({ id: 'urn:alarm', 'otv2:subscribedEvents': [{ 'otv2:event': 'overheated', 'otv2:source': ['urn:boiler'] }] });

    const graph = buildThingGraph(subscriber, {});

    expect(nodeIds(graph)).toEqual(['thing:urn:alarm', 'thing:urn:boiler', 'thing:urn:boiler#event:overheated']);
    expect(graph.edges.map((e) => e.label ?? 'subscription').sort()).toEqual(['hasEvent', 'subscription']);
  });

  it('marks a subscription as handled when a rule of the subscriber reacts to its event', () => {
    const meter = loaded({
      id: 'urn:meter',
      'otv2:subscribedEvents': [{ 'otv2:event': 'started', 'otv2:source': ['urn:pump'] }],
      'otv2:rules': { onStarted: ruleFor('started') },
    });

    const [subscription] = subscriptionEdges(buildThingGraph(meter, {}));

    expect(subscription).toMatchObject({ data: { hasRule: true } });
    expect(badgeIcons(subscription)).toEqual(['rss']);
    expect(subscription.style?.strokeDasharray).toBeUndefined();
  });

  it('marks the subscriptions of the root that are not saved yet', () => {
    const meter = loaded({ id: 'urn:meter', 'otv2:subscribedEvents': [{ 'otv2:event': 'started', 'otv2:source': ['urn:pump'] }] });

    const [subscription] = subscriptionEdges(buildThingGraph(meter, {}, { pendingSubscriptions: new Set(['started|urn:pump']) }));

    expect(badgeIcons(subscription)).toEqual(['rss', 'exclamation-triangle', 'pen']);
  });

  it('tells which events the root can still subscribe to', () => {
    const meter = loaded({
      id: 'urn:meter',
      events: { measured: {} },
      links: [{ href: 'urn:pump', rel: 'reads' }],
      'otv2:subscribedEvents': [{ 'otv2:event': 'started', 'otv2:source': ['urn:pump'] }],
    });
    const pumpWithEvents = loaded({ id: 'urn:pump', events: { started: {}, stopped: {} } });

    const events = Object.fromEntries(
      buildThingGraph(meter, { 'urn:pump': pumpWithEvents }).nodes.filter((n) => n.id.includes('#event:')).map((n) => [n.id, n.data])
    );

    expect(events['thing:urn:pump#event:stopped']).toMatchObject({ ownerThingId: 'urn:pump', isOwnedByRoot: false, rootListens: false });
    expect(events['thing:urn:pump#event:started']).toMatchObject({ rootListens: true });
    expect(events['thing:urn:meter#event:measured']).toMatchObject({ isOwnedByRoot: true });
  });
});

describe('eventsHandledByRules', () => {
  it('finds the events compared with eventName in guided and advanced rules', () => {
    const thing = {
      id: 'urn:meter',
      'otv2:rules': {
        guided: ruleFor('a'),
        reversed: { 'otv2:if': { '===': ['b', { var: 'eventName' }] } },
        nested: { 'otv2:if': { or: [{ and: [{ '==': [{ var: 'eventName' }, 'c'] }, { '>': [{ var: 'x' }, 1] }] }] } },
        list: { 'otv2:if': { in: [{ var: 'eventName' }, ['d', 'e']] } },
        unrelated: { 'otv2:if': { '==': [{ var: 'mode' }, 'f'] } },
      },
    } as unknown as WoTThing;

    expect([...eventsHandledByRules(thing)].sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
});
