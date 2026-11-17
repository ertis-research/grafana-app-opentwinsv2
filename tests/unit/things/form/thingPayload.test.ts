import {
  buildThingDescription,
  emptyThingFields,
  newAction,
  newEvent,
  newProperty,
  newRuleKey,
  parseThingDescription,
  thingFormIssue,
  thingJsonIssue,
  ThingFormFields,
  withTypeFirst,
} from 'pages/things/form/thingPayload';

/** Example of the opentwinsv2 repository (examples/derivedProperty/td.json): rules and a derived property. */
const derivedPropertyTd = {
  '@context': ['https://www.w3.org/2019/wot/td/v1'],
  title: 'PowerMeterThing',
  id: 'urn:dev:ops:power-meter-001',
  'otv2:subscribedEvents': [{ 'otv2:event': 'mqtt:changes_devices_power' }],
  'otv2:rules': {
    updatePower: {
      'otv2:description': 'Update device1Power from MQTT events',
      'otv2:if': { '==': [{ var: 'eventName' }, 'mqtt:changes_devices_power'] },
      'otv2:then': { 'otv2:updateState': { device1Power: { value: { var: 'payload.device1Power' } } } },
    },
  },
  properties: {
    device1Power: { type: 'number', description: 'Power of device 1 in watts' },
    totalPower: { type: 'number', readOnly: true, 'otv2:jsonLogic': { '+': [{ var: 'device1Power' }, { var: 'device2Power' }] } },
  },
};

const pumpFields = (): ThingFormFields => ({
  ...emptyThingFields(),
  id: 'urn:dev:plant:pump-1',
  title: 'Pump 1',
  semanticTypes: ['saref:Pump'],
  properties: [{ ...newProperty(), name: 'speed', type: 'integer', unit: 'rpm', defaultValue: '0', readOnly: true }],
  events: [{ ...newEvent(), name: 'overheating', dataType: 'object', dataExtra: { properties: { temperature: { description: 'C', type: 'number' } } } }],
  actions: [{ ...newAction(), name: 'stop', inputType: 'boolean' }],
  links: [{ rel: 'otv2:hasPart', href: 'urn:dev:plant:motor-1' }],
});

describe('buildThingDescription', () => {
  it('writes a TD the Things service can read: string context, type first in every data schema', () => {
    const td = buildThingDescription(pumpFields());
    expect(td['@context']).toEqual(['https://www.w3.org/2022/wot/td/v1.1']);
    expect(td['@type']).toBe('saref:Pump');
    expect(td.properties?.speed).toEqual({ type: 'integer', unit: 'rpm', readOnly: true, observable: true, default: 0 });
    expect(Object.keys(td.properties?.speed)[0]).toBe('type');
    expect(Object.keys(td.events.overheating.data.properties.temperature)[0]).toBe('type');
    expect(td.actions.stop).toEqual({ input: { type: 'boolean' } });
    expect(thingJsonIssue(JSON.stringify(td))).toBeNull();
  });

  it('leaves out what was not filled in', () => {
    const td = buildThingDescription({ ...emptyThingFields(), id: 'urn:dev:x' });
    expect(Object.keys(td)).toEqual(['@context', 'id']);
  });
});

describe('parseThingDescription', () => {
  it('reads a TD back without losing anything, including content the form does not edit', () => {
    const td = {
      ...derivedPropertyTd,
      security: ['nosec_sc'],
      securityDefinitions: { nosec_sc: { scheme: 'nosec' } },
      properties: { ...derivedPropertyTd.properties, mode: { type: 'string', enum: ['auto', 'manual'], forms: [] } },
      events: { alarm: { data: { type: 'string' }, forms: [] } },
      actions: { reset: { forms: [{ href: 'http://pump/reset' }] } },
    };
    expect(buildThingDescription(parseThingDescription(td)!)).toEqual(td);
  });

  it('gives back the values of a form', () => {
    expect(parseThingDescription(buildThingDescription(pumpFields()))).toEqual(pumpFields());
  });

  it('rejects what the form cannot hold', () => {
    expect(parseThingDescription([])).toBeNull();
    expect(parseThingDescription({ id: 'urn:dev:x', properties: { p: { type: 'decimal' } } })).toBeNull();
    expect(parseThingDescription({ id: 'urn:dev:x', '@context': [{ otv2: 'https://example.com' }] })).toBeNull();
  });
});

describe('withTypeFirst', () => {
  it('moves "type" first in nested schemas', () => {
    const ordered = withTypeFirst({ items: { minimum: 0, type: 'number' }, type: 'array' }) as any;
    expect(Object.keys(ordered)).toEqual(['type', 'items']);
    expect(Object.keys(ordered.items)).toEqual(['type', 'minimum']);
  });
});

describe('thingFormIssue', () => {
  it('accepts a complete form and explains the problems', () => {
    expect(thingFormIssue(pumpFields())).toBeNull();
    expect(thingFormIssue({ ...pumpFields(), id: 'pump 1' })).toMatch(/urn:<namespace>:<name>/);
    expect(thingFormIssue({ ...pumpFields(), id: 'http://plant/pump' })).toMatch(/urn:<namespace>:<name>/);
    expect(thingFormIssue({ ...pumpFields(), id: 'urn:pump' })).toMatch(/urn:<namespace>:<name>/);
    expect(thingFormIssue({ ...pumpFields(), id: 'urn:dev:pump 1' })).toMatch(/without spaces/);
    expect(thingFormIssue({ ...pumpFields(), properties: [newProperty()] })).toMatch(/needs a name/);
    const repeated = pumpFields();
    repeated.properties.push({ ...repeated.properties[0] });
    expect(thingFormIssue(repeated)).toMatch(/two properties called "speed"/);
    expect(thingFormIssue({ ...pumpFields(), properties: [{ ...newProperty(), name: 'x', type: 'integer', defaultValue: '1.5' }] })).toMatch(/whole number/);
    expect(thingFormIssue({ ...pumpFields(), properties: [{ ...newProperty(), name: 'x', isDerived: true, derivedLogic: '{' }] })).toMatch(/JsonLogic/);
    expect(thingFormIssue({ ...pumpFields(), properties: [{ ...newProperty(), name: 'x', isDerived: true }] })).toMatch(/Write the expression/);
  });
});

describe('relations, subscriptions and rules', () => {
  it('cleans what is written in their cards', () => {
    const td = buildThingDescription({
      ...pumpFields(),
      links: [{ rel: ' feeds ', href: ' urn:dev:plant:tank-1 ', type: '' }],
      subscribedEvents: [{ 'otv2:event': ' tank.level ', 'otv2:type': '', 'otv2:source': [], 'otv2:autoEmitState': false }],
    });
    expect(td.links).toEqual([{ rel: 'feeds', href: 'urn:dev:plant:tank-1' }]);
    expect(td['otv2:subscribedEvents']).toEqual([{ 'otv2:event': 'tank.level', 'otv2:autoEmitState': false }]);
  });

  it('writes the rules by name and leaves out the ones that cannot be built yet', () => {
    const rule = { 'otv2:if': { '==': [{ var: 'eventName' }, 'tank.level'] } };
    const td = buildThingDescription({
      ...pumpFields(),
      rules: [
        { key: newRuleKey(), name: 'onLevel', rule, problems: [] },
        { key: newRuleKey(), name: 'draft', rule: null, problems: [] },
      ],
    });
    expect(td['otv2:rules']).toEqual({ onLevel: rule });
  });

  it('explains what keeps them from being saved', () => {
    expect(thingFormIssue({ ...pumpFields(), links: [{ rel: 'feeds', href: '' }] })).toMatch(/relation name and a target/);
    expect(thingFormIssue({ ...pumpFields(), subscribedEvents: [{ 'otv2:event': 'a' }, { 'otv2:event': 'a ' }] })).toMatch(/subscribed twice/);
    const rule = { key: newRuleKey(), name: 'onLevel', rule: {}, problems: [] };
    expect(thingFormIssue({ ...pumpFields(), rules: [rule, { ...rule, key: newRuleKey() }] })).toMatch(/two rules called "onLevel"/);
    expect(thingFormIssue({ ...pumpFields(), rules: [{ ...rule, rule: null }] })).toMatch(/Fix the JSON/);
    expect(thingFormIssue({ ...pumpFields(), rules: [{ ...rule, problems: ['Choose the event.'] }] })).toMatch(/Rule "onLevel": Choose the event/);
  });
});

describe('thingJsonIssue', () => {
  it('catches what the Things service would answer with a bare 500', () => {
    expect(thingJsonIssue(JSON.stringify(derivedPropertyTd))).toBeNull();
    expect(thingJsonIssue('{"id": "pump"}')).toMatch(/urn:<namespace>:<name>/);
    expect(thingJsonIssue('{"id": "urn:dev:x", "@context": ["https://www.w3.org/2022/wot/td/v1.1", {"otv2": "x"}]}')).toMatch(/only contain strings/);
    expect(thingJsonIssue('{"id": "urn:dev:x", "properties": {"p": {"title": "P", "type": "number"}}}')).toMatch(/must be the first key/);
    expect(thingJsonIssue('{"id": "urn:dev:x", "events": {"e": {"data": {"title": "x"}}}}')).toMatch(/needs a "type"/);
    expect(thingJsonIssue('{"id": "urn:dev:x", "otv2:subscribedEvents": [{"otv2:source": []}]}')).toMatch(/otv2:event/);
  });
});
