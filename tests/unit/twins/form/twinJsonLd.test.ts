import {
  buildOntologyInstanceGraph,
  buildScratchTwinGraph,
  buildThingDescription,
  findTwinDraftProblems,
  thingDescriptionToDraft,
  toOntologyPredicate,
  toOntologyTypeId,
} from 'pages/twins/form/twinJsonLd';
import {
  NewThingNodeData,
  RelationType,
  TwinEdgeData,
  TwinFlowEdge,
  TwinFlowNode,
  TwinFormMode,
  TwinNodeData,
  TwinNodeKind,
} from 'pages/twins/form/twinForm.types';
import { buildThingDescription as buildThingFormDescription, emptyThingFields, newAction, newEvent, newProperty } from 'pages/things/form/thingPayload';

const node =(id: string, data: TwinNodeData): TwinFlowNode => ({ id, position: { x: 0, y: 0 }, data });

const edge = (source: string, target: string, data: Partial<TwinEdgeData>): TwinFlowEdge => ({
  id: `${source}-${target}`,
  source,
  target,
  data: {
    predicate: 'relatedTo',
    relationType: RelationType.ASSOCIATIVE,
    isBidirectional: false,
    disabled: false,
    isAuto: false,
    ...data,
  },
});

const existingThing = (entityId: string): TwinNodeData => ({
  kind: TwinNodeKind.EXISTING_THING,
  entityId,
  label: entityId,
  properties: {},
  actions: {},
  events: {},
  links: [],
  pendingLinks: [],
});

const newThing = (overrides: Partial<NewThingNodeData> = {}): NewThingNodeData => ({
  kind: TwinNodeKind.NEW_THING,
  entityId: 'urn:dev:tank-1',
  label: 'Tank 1',
  description: '',
  properties: [],
  actions: [],
  events: [],
  links: [],
  ...overrides,
});

const instance = (entityId: string, typeId: string, label = entityId): TwinNodeData => ({
  kind: TwinNodeKind.ONTOLOGY_INSTANCE,
  entityId,
  label,
  templateNodeId: 'http://example.org/template',
  templateLabel: 'template',
  typeId,
  color: '#fff',
  properties: {},
});

describe('ontology identifiers', () => {
  it('prefixes the local name of the IRI with the ontology id', () => {
    expect(toOntologyTypeId('movies', 'http://example.org/movie1')).toBe('movies:movie1');
    expect(toOntologyTypeId('movies', 'http://schema.org/terms#Person')).toBe('movies:Person');
    expect(toOntologyPredicate('movies', 'director')).toBe('movies:director');
  });
});

describe('buildScratchTwinGraph', () => {
  it('references Things by id and writes context literals with their types', () => {
    const graph = buildScratchTwinGraph(
      [
        node('a', existingThing('urn:dev:sensor-1')),
        node('b', newThing()),
        node('c', {
          kind: TwinNodeKind.CONTEXT,
          entityId: 'urn:ctx:room-101',
          label: 'urn:ctx:room-101',
          contextType: 'Room',
          properties: [
            { name: 'floor', value: '1', valueType: 'number' },
            { name: 'heated', value: 'true', valueType: 'boolean' },
            { name: 'name', value: 'Lab', valueType: 'string' },
          ],
        }),
      ],
      [edge('c', 'a', { predicate: 'otv2:hasPart', relationType: RelationType.AGGREGATION })]
    );

    expect(graph).toEqual({
      '@graph': [
        { '@id': 'urn:dev:sensor-1' },
        { '@id': 'urn:dev:tank-1' },
        {
          '@id': 'urn:ctx:room-101',
          '@type': 'Room',
          floor: 1,
          heated: true,
          name: 'Lab',
          'otv2:hasPart': [{ '@id': 'urn:dev:sensor-1' }],
        },
      ],
    });
    expect(graph).not.toHaveProperty('@context');
  });

  it('mirrors bidirectional relationships without duplicating a hand-drawn reverse edge', () => {
    const graph = buildScratchTwinGraph(
      [node('a', existingThing('A')), node('b', existingThing('B'))],
      [
        edge('a', 'b', { predicate: 'connectedTo', isBidirectional: true }),
        edge('b', 'a', { predicate: 'connectedTo' }),
      ]
    );

    expect(graph['@graph']).toEqual([
      { '@id': 'A', connectedTo: [{ '@id': 'B' }] },
      { '@id': 'B', connectedTo: [{ '@id': 'A' }] },
    ]);
  });

  it('writes type nodes as @type, next to the free-text type of context nodes', () => {
    const graph = buildScratchTwinGraph(
      [
        node('a', { ...existingThing('urn:dev:sensor-1'), typeNodeIds: ['b', 'removed'] }),
        node('b', existingThing('urn:dev:sensor-model')),
        node('c', { kind: TwinNodeKind.CONTEXT, entityId: 'urn:ctx:room', label: 'Room 101', contextType: 'Room', properties: [], typeNodeIds: ['d'] }),
        node('d', { kind: TwinNodeKind.CONTEXT, entityId: 'urn:ctx:room-type', label: '', contextType: '', properties: [] }),
      ],
      []
    );

    expect(graph['@graph']).toEqual([
      { '@id': 'urn:dev:sensor-1', '@type': 'urn:dev:sensor-model' },
      { '@id': 'urn:dev:sensor-model' },
      { '@id': 'urn:ctx:room', title: 'Room 101', '@type': ['Room', 'urn:ctx:room-type'] },
      { '@id': 'urn:ctx:room-type' },
    ]);
  });

  it('skips disabled edges and ontology templates', () => {
    const graph = buildScratchTwinGraph(
      [
        node('a', existingThing('A')),
        node('b', existingThing('B')),
        node('t', {
          kind: TwinNodeKind.ONTOLOGY_TEMPLATE,
          entityId: 'http://example.org/T',
          label: 'T',
          typeId: 'o:T',
          types: [],
          color: '#fff',
          properties: {},
        }),
      ],
      [edge('a', 'b', { disabled: true })]
    );

    expect(graph['@graph']).toEqual([{ '@id': 'A' }, { '@id': 'B' }]);
  });
});

describe('buildOntologyInstanceGraph', () => {
  it('exports only instances, with their ontology type, title and prefixed relationships', () => {
    const graph = buildOntologyInstanceGraph(
      [
        node('i1', instance('urn:example:thing1', 'movies:director1', 'Alice')),
        node('i2', instance('urn:example:thing2', 'movies:movie1')),
        node('ctx', {
          kind: TwinNodeKind.CONTEXT,
          entityId: 'urn:ctx:ignored',
          label: '',
          contextType: '',
          properties: [],
        }),
      ],
      [edge('i2', 'i1', { predicate: 'movies:director' })]
    );

    expect(graph).toEqual({
      '@graph': [
        { '@id': 'urn:example:thing1', '@type': 'movies:director1', title: 'Alice' },
        { '@id': 'urn:example:thing2', '@type': 'movies:movie1', 'movies:director': [{ '@id': 'urn:example:thing1' }] },
      ],
    });
  });
});

describe('buildThingDescription', () => {
  const tank = () =>
    newThing({
      description: 'Water tank',
      properties: [{ name: 'level', type: 'number', readOnly: true }],
      actions: [{ name: 'drain', inputType: 'integer' }],
      events: [{ name: 'overflow', dataType: 'boolean', description: 'Level above limit' }],
    });

  it('maps the form definition to WoT affordances as TD 1.1', () => {
    expect(buildThingDescription(tank())).toEqual({
      '@context': ['https://www.w3.org/2022/wot/td/v1.1'],
      id: 'urn:dev:tank-1',
      title: 'Tank 1',
      description: 'Water tank',
      properties: { level: { type: 'number', readOnly: true, observable: true } },
      actions: { drain: { input: { type: 'integer' } } },
      events: { overflow: { description: 'Level above limit', data: { type: 'boolean' } } },
    });
  });

  it('equals the Thing Description of the Things form for the same definition', () => {
    const thingsFormTd = buildThingFormDescription({
      ...emptyThingFields(),
      id: 'urn:dev:tank-1',
      title: 'Tank 1',
      description: 'Water tank',
      properties: [{ ...newProperty(), name: 'level', type: 'number', readOnly: true }],
      actions: [{ ...newAction(), name: 'drain', inputType: 'integer' }],
      events: [{ ...newEvent(), name: 'overflow', dataType: 'boolean', description: 'Level above limit' }],
    });

    expect(buildThingDescription(tank())).toEqual(thingsFormTd);
  });

  it('omits empty affordance maps and an unchecked readOnly', () => {
    expect(buildThingDescription(newThing())).toEqual({
      '@context': ['https://www.w3.org/2022/wot/td/v1.1'],
      id: 'urn:dev:tank-1',
      title: 'Tank 1',
    });

    const td = buildThingDescription(newThing({ properties: [{ name: 'level', type: 'number', readOnly: false }] }));
    expect(td.properties).toEqual({ level: { type: 'number', observable: true } });
  });
});

describe('thingDescriptionToDraft', () => {
  const pastedTd = {
    '@context': 'https://www.w3.org/2022/wot/td/v1.1',
    id: 'urn:dev:ops:lamp-1',
    title: 'Lamp',
    securityDefinitions: { nosec_sc: { scheme: 'nosec' } },
    security: ['nosec_sc'],
    properties: {
      status: { type: 'string', enum: ['on', 'off'], readOnly: true, forms: [{ href: 'https://lamp/status' }] },
    },
    actions: {
      toggle: { input: { type: 'object', properties: { on: { type: 'boolean' } } }, forms: [{ href: 'https://lamp/toggle' }] },
    },
    events: { overheated: { data: { type: 'number', unit: 'celsius' }, forms: [{ href: 'https://lamp/oh' }] } },
    links: [{ href: 'urn:dev:ops:room-1', rel: 'locatedIn', type: 'application/td+json' }],
  };

  it('round-trips a Thing Description that is not edited', () => {
    const draft = thingDescriptionToDraft(JSON.stringify(pastedTd));

    expect(draft.entityId).toBe('urn:dev:ops:lamp-1');
    expect(draft.properties[0]).toMatchObject({ name: 'status', type: 'string', readOnly: true });
    expect(draft.actions[0]).toMatchObject({ name: 'toggle', inputType: 'object' });
    expect(draft.links[0]).toMatchObject({ href: 'urn:dev:ops:room-1', rel: 'locatedIn' });
    expect(buildThingDescription(draft)).toEqual(pastedTd);
  });

  it('replaces the imported schema only when its type is changed', () => {
    const draft = thingDescriptionToDraft(JSON.stringify(pastedTd));
    const td = buildThingDescription({
      ...draft,
      properties: [{ ...draft.properties[0], type: 'boolean' }],
      actions: [{ ...draft.actions[0], inputType: undefined }],
    });

    expect(td.properties).toEqual({ status: { forms: [{ href: 'https://lamp/status' }], type: 'boolean', readOnly: true } });
    expect(td.actions).toEqual({ toggle: { forms: [{ href: 'https://lamp/toggle' }] } });
  });

  it('keeps an imported TD 1.0 context', () => {
    const draft = thingDescriptionToDraft(JSON.stringify({ ...pastedTd, '@context': 'https://www.w3.org/2019/wot/td/v1' }));

    expect(buildThingDescription(draft)['@context']).toBe('https://www.w3.org/2019/wot/td/v1');
  });

  it('puts "type" first in imported schemas, also after a type change', () => {
    const draft = thingDescriptionToDraft(
      JSON.stringify({
        id: 'urn:dev:ops:lamp-1',
        properties: { config: { description: 'Settings', type: 'object', properties: { on: { unit: 'x', type: 'boolean' } } } },
        actions: { toggle: { input: { enum: ['a'], type: 'string' } } },
        events: { alarm: { data: { unit: 'c', type: 'number' } } },
      })
    );
    const td = buildThingDescription(draft);
    const config = td.properties?.config as Record<string, unknown>;

    expect(Object.keys(config)[0]).toBe('type');
    expect(Object.keys((config.properties as Record<string, object>).on)[0]).toBe('type');
    expect(Object.keys((td.actions?.toggle as { input: object }).input)[0]).toBe('type');
    expect(Object.keys((td.events?.alarm as { data: object }).data)[0]).toBe('type');

    const changed = buildThingDescription({ ...draft, properties: [{ ...draft.properties[0], type: 'string' }] });
    expect(Object.keys(changed.properties?.config as object)[0]).toBe('type');
  });

  it('does not keep an imported readOnly true once it is unchecked, but keeps an explicit false', () => {
    const draft = thingDescriptionToDraft(JSON.stringify(pastedTd));
    const unchecked = buildThingDescription({ ...draft, properties: [{ ...draft.properties[0], readOnly: false }] });
    expect(unchecked.properties?.status).not.toHaveProperty('readOnly');

    const explicitFalse = thingDescriptionToDraft(JSON.stringify({ id: 'urn:a:b', properties: { p: { type: 'number', readOnly: false } } }));
    expect(buildThingDescription(explicitFalse).properties?.p).toEqual({ type: 'number', readOnly: false });
  });

  it('rejects text that is not a Thing Description', () => {
    expect(() => thingDescriptionToDraft('{ nope')).toThrow('The text is not valid JSON');
    expect(() => thingDescriptionToDraft('[]')).toThrow('A Thing Description must be a JSON object.');
    expect(() => thingDescriptionToDraft('{"properties": []}')).toThrow('"properties" must be an object');
  });
});

describe('findTwinDraftProblems', () => {
  it('is empty for a valid scratch draft', () => {
    expect(
      findTwinDraftProblems({ mode: TwinFormMode.SCRATCH, twinId: 'urn:twin', nodes: [node('a', existingThing('A'))] })
    ).toEqual([]);
  });

  it('reports missing twin id, ontology and instances', () => {
    expect(findTwinDraftProblems({ mode: TwinFormMode.ONTOLOGY, twinId: ' ', nodes: [] })).toEqual([
      'Enter a Twin ID.',
      'Select an ontology.',
      'Create at least one ontology instance.',
    ]);
  });

  it('requires URNs for the twin and for the Things it creates', () => {
    expect(
      findTwinDraftProblems({
        mode: TwinFormMode.SCRATCH,
        twinId: 'my-twin',
        nodes: [node('a', existingThing('legacy-id')), node('b', newThing({ entityId: 'tank-1' }))],
      })
    ).toEqual(['The Twin ID must start with "urn:".', 'Thing IDs must start with "urn:": tank-1.']);
  });

  it('reports duplicated node ids and affordance names', () => {
    const problems = findTwinDraftProblems({
      mode: TwinFormMode.SCRATCH,
      twinId: 'urn:twin',
      nodes: [
        node('a', existingThing('urn:dev:tank-1')),
        node('b', newThing({ properties: [{ name: 'level', type: 'number', readOnly: true }], events: [{ name: 'level' }] })),
      ],
    });

    expect(problems).toEqual([
      'Node IDs must be unique: urn:dev:tank-1.',
      'Duplicated affordance names in urn:dev:tank-1: level.',
    ]);
  });
});
