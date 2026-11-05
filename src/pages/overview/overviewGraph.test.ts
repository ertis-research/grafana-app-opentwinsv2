import { WoTThing } from 'types/wot.types';
import { EMPTY_CANVAS, OverviewCanvas, OverviewData, buildOverviewGraph, computeOverviewHighlight, ontologyNodeId } from './overviewGraph';

const thing = (id: string, overrides: Partial<WoTThing> = {}): WoTThing => ({ id, title: id, ...overrides });

const data = (overrides: Partial<OverviewData> = {}): OverviewData => ({
  thingDescriptions: {},
  twinMembers: {},
  memberNames: {},
  contextualIds: {},
  ontologyClasses: {},
  twinGraphs: {},
  ...overrides,
});

const canvas = (overrides: Partial<OverviewCanvas> = {}): OverviewCanvas => ({ ...EMPTY_CANVAS, ...overrides });

const edgeKinds = (edges: ReturnType<typeof buildOverviewGraph>['edges']) =>
  edges.map((e) => `${e.data!.kind}:${e.source}->${e.target}`).sort();

describe('buildOverviewGraph', () => {
  it('draws a Thing shared by two twins once, marked as member of both', () => {
    const { nodes, edges } = buildOverviewGraph(
      canvas({ twins: ['urn:twin:a', 'urn:twin:b'] }),
      data({ twinMembers: { 'urn:twin:a': ['urn:pump', 'urn:tank'], 'urn:twin:b': ['urn:pump'] } })
    );

    expect(nodes.map((n) => n.id).sort()).toEqual(['urn:pump', 'urn:tank', 'urn:twin:a', 'urn:twin:b']);
    expect(nodes.find((n) => n.id === 'urn:pump')!.data.memberOf.map((m) => m.twinId)).toEqual(['urn:twin:a', 'urn:twin:b']);
    expect(edgeKinds(edges)).toEqual(['member:urn:twin:a->urn:pump', 'member:urn:twin:a->urn:tank', 'member:urn:twin:b->urn:pump']);
  });

  it('uses a single node for a twin and its interface Thing', () => {
    const { nodes } = buildOverviewGraph(canvas({ twins: ['urn:twin:a'], things: ['urn:twin:a'] }), data());

    expect(nodes).toHaveLength(1);
    expect(nodes[0].data.kind).toBe('twin');
  });

  it('only draws relations whose both ends are on the canvas and counts the rest', () => {
    const pump = thing('urn:pump', {
      links: [{ href: 'urn:tank', rel: 'feeds' }, { href: 'urn:valve', rel: 'controls' }],
      'otv2:subscribedEvents': [{ 'otv2:event': 'mqtt:telemetry', 'otv2:source': ['urn:connections:mqtt:plant'] }],
    });
    const { nodes, edges } = buildOverviewGraph(
      canvas({ things: ['urn:pump', 'urn:tank', 'urn:connections:mqtt:plant'] }),
      data({ thingDescriptions: { 'urn:pump': pump } })
    );

    expect(edgeKinds(edges)).toEqual(['link:urn:pump->urn:tank', 'subscription:urn:connections:mqtt:plant->urn:pump']);
    expect(nodes.find((n) => n.id === 'urn:pump')!.data.hiddenRelated).toEqual(['urn:valve']);
    expect(nodes.find((n) => n.id === 'urn:connections:mqtt:plant')!.data.kind).toBe('connection');
  });

  it('relates Things to the ontologies that type them', () => {
    const { edges } = buildOverviewGraph(
      canvas({ things: ['urn:pump'], ontologies: ['plant'] }),
      data({ thingDescriptions: { 'urn:pump': thing('urn:pump', { '@type': 'plant:Pump' }) }, ontologyClasses: { plant: ['Pump'] } })
    );

    expect(edgeKinds(edges)).toEqual([`typedBy:urn:pump->${ontologyNodeId('plant')}`]);
  });

  it('labels twin members without a Thing as contextual nodes with their name in the twin', () => {
    const { nodes } = buildOverviewGraph(
      canvas({ twins: ['urn:twin:a'] }),
      data({ twinMembers: { 'urn:twin:a': ['urn:rotor'] }, memberNames: { 'urn:rotor': 'Rotor' }, contextualIds: { 'urn:rotor': true } })
    );

    expect(nodes.find((n) => n.id === 'urn:rotor')!.data).toMatchObject({ kind: 'context', label: 'Rotor' });
  });

  it('draws the relations of a twin graph and shows its types and properties on the members', () => {
    const { nodes, edges } = buildOverviewGraph(
      canvas({ twins: ['urn:twin:a'] }),
      data({
        twinMembers: { 'urn:twin:a': ['urn:rotor', 'urn:blade'] },
        twinGraphs: {
          'urn:twin:a': {
            nodes: { 'urn:rotor': { label: 'Rotor Hub', types: ['Rotor'], properties: { status: 'ok' } } },
            relations: [{ source: 'urn:rotor', target: 'urn:blade', label: 'hasPart' }],
          },
        },
      })
    );

    expect(edgeKinds(edges)).toContain('relation:urn:rotor->urn:blade');
    expect(nodes.find((n) => n.id === 'urn:rotor')!.data).toMatchObject({ label: 'Rotor Hub', types: ['Rotor'], properties: { status: 'ok' } });
  });

  it('lets only the entities the user added be removed', () => {
    const { nodes } = buildOverviewGraph(canvas({ twins: ['urn:twin:a'], things: ['urn:tank'] }), data({ twinMembers: { 'urn:twin:a': ['urn:pump'] } }));

    expect(Object.fromEntries(nodes.map((n) => [n.id, n.data.removable]))).toEqual({ 'urn:twin:a': true, 'urn:pump': false, 'urn:tank': true });
  });
});

describe('computeOverviewHighlight', () => {
  const graph = buildOverviewGraph(
    canvas({ twins: ['urn:twin:a', 'urn:twin:b'], things: ['urn:alone'] }),
    data({ twinMembers: { 'urn:twin:a': ['urn:pump', 'urn:tank'], 'urn:twin:b': ['urn:pump', 'urn:valve'] } })
  );

  it('lights up every whole twin a shared Thing belongs to', () => {
    const lit = computeOverviewHighlight('urn:pump', graph.nodes, graph.edges)!;

    expect([...lit].sort()).toEqual(['urn:pump', 'urn:tank', 'urn:twin:a', 'urn:twin:b', 'urn:valve']);
  });

  it('lights up only the direct neighbours of a hovered Thing', () => {
    const lit = computeOverviewHighlight('urn:pump', graph.nodes, graph.edges, { wholeTwinsOfMembers: false })!;

    expect([...lit].sort()).toEqual(['urn:pump', 'urn:twin:a', 'urn:twin:b']);
  });

  it('lights up a twin with its members only', () => {
    const lit = computeOverviewHighlight('urn:twin:a', graph.nodes, graph.edges)!;

    expect([...lit].sort()).toEqual(['urn:pump', 'urn:tank', 'urn:twin:a']);
  });

  it('highlights nothing without a selection', () => {
    expect(computeOverviewHighlight(null, graph.nodes, graph.edges)).toBeNull();
  });
});
