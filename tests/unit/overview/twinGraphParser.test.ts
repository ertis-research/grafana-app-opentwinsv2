import { parseTwinGraph } from 'pages/overview/twinGraphParser';

// jsonld cannot be loaded under jsdom: the documents below are already in the expanded form it returns
jest.mock('jsonld', () => ({ expand: async (doc: { '@graph': unknown[] }) => doc['@graph'] }));
// Only the edge styles of the shared parser use it, and the twin graph does not need them
jest.mock('@grafana/runtime', () => ({ config: {} }));

const VOCAB = 'http://example.org/properties/';
const ref = (id: string) => [{ '@id': id }];
const literal = (value: unknown) => [{ '@value': value }];

describe('parseTwinGraph', () => {
  it('matches a Thing exported under its title to the member with that name', async () => {
    const graph = await parseTwinGraph(
      {
        '@graph': [
          { '@id': `${VOCAB}Weather station 01`, [`${VOCAB}irradiance`]: literal(800), [`${VOCAB}installedOn`]: ref('urn:example:building-a') },
          { '@id': 'urn:example:building-a', '@type': [`${VOCAB}Building`], [`${VOCAB}title`]: literal('Building A') },
        ],
      },
      [
        { thingId: 'urn:example:weather-station-01', name: 'Weather station 01' },
        { thingId: 'urn:example:building-a', name: 'urn:example:building-a' },
      ]
    );

    expect(graph.relations).toEqual([{ source: 'urn:example:weather-station-01', target: 'urn:example:building-a', label: 'installedOn' }]);
    expect(graph.nodes['urn:example:weather-station-01'].properties).toMatchObject({ irradiance: 800 });
    expect(graph.nodes['urn:example:building-a']).toMatchObject({ types: ['Building'] });
  });

  it('does not match by name when two members share it', async () => {
    const graph = await parseTwinGraph(
      { '@graph': [{ '@id': `${VOCAB}Sensor`, [`${VOCAB}locatedIn`]: ref('urn:room') }] },
      [
        { thingId: 'urn:sensor-1', name: 'Sensor' },
        { thingId: 'urn:sensor-2', name: 'Sensor' },
        { thingId: 'urn:room' },
      ]
    );

    expect(graph.nodes).toEqual({});
    expect(graph.relations).toEqual([]);
  });
});
