import {
  buildConnectionThing,
  connectionFormIssue,
  ConnectionFormFields,
  emptyConnectionFields,
  jsonIssue,
  parseConnectionThing,
} from 'pages/connections/form/connectionPayload';

const mqttFields = (): ConnectionFormFields => ({
  ...emptyConnectionFields('mqtt'),
  identifier: 'plant-sensors',
  title: 'Plant sensors',
  mqtt: { urls: [{ protocol: 'tcp', host: 'broker:1883' }], topics: ['plant/+/temperature'] },
});

const kafkaFields = (): ConnectionFormFields => ({
  ...emptyConnectionFields('kafka'),
  identifier: 'events',
  kafka: { addresses: [{ host: 'kafka-1', port: '9092' }], topics: ['opentwins.events'], consumerGroup: 'otv2' },
  auth: { enabled: true, username: 'user', password: 'secret' },
  settings: [{ key: 'checkpoint_limit', type: 'integer', value: '1024' }],
});

const natsFields = (): ConnectionFormFields => ({
  ...emptyConnectionFields('nats'),
  identifier: 'telemetry',
  settings: [
    { key: 'urls', type: 'array', value: '["nats://nats:4222"]' },
    { key: 'subject', type: 'string', value: 'telemetry.>' },
    { key: 'auto_replay_nacks', type: 'boolean', value: 'true' },
    { key: 'tls', type: 'map', value: '{"enabled":false}' },
  ],
});

describe('buildConnectionThing', () => {
  it('builds an MQTT connection with the default client id', () => {
    const thing = buildConnectionThing(mqttFields());
    expect(thing.id).toBe('urn:connections:mqtt:plant-sensors');
    expect(thing.title).toBe('Plant sensors');
    expect(thing.properties).toEqual({
      urls: { type: 'array', const: ['tcp://broker:1883'], readOnly: true },
      topics: { type: 'array', const: ['plant/+/temperature'], readOnly: true },
      client_id: { type: 'string', const: 'otv2', readOnly: true },
    });
  });

  it('builds a Kafka connection with credentials and typed settings', () => {
    const { properties } = buildConnectionThing(kafkaFields());
    expect(properties?.addresses.const).toEqual(['kafka-1:9092']);
    expect(properties?.consumer_group.const).toBe('otv2');
    expect(properties?.checkpoint_limit).toEqual({ type: 'integer', const: 1024, readOnly: true });
    expect(properties?.connectionUser.const).toBe('user');
  });

  it('builds any other Benthos input from its settings, with types the orchestrator accepts', () => {
    const thing = buildConnectionThing(natsFields());
    expect(thing.id).toBe('urn:connections:nats:telemetry');
    expect(thing.title).toBe('telemetry');
    expect(Object.keys(thing.properties ?? {})).toEqual(['urls', 'subject', 'auto_replay_nacks', 'tls']);
    expect(thing.properties?.tls).toEqual({ type: 'map', const: { enabled: false }, readOnly: true });
  });

  it('ignores credentials for inputs whose authentication the orchestrator does not apply', () => {
    const fields = { ...natsFields(), auth: { enabled: true, username: 'u', password: 'p' } };
    expect(buildConnectionThing(fields).properties?.connectionUser).toBeUndefined();
  });
});

describe('parseConnectionThing', () => {
  it.each([['mqtt', mqttFields()], ['kafka', kafkaFields()], ['nats', natsFields()]])(
    'gives back the form values of a %s connection',
    (_input, fields) => {
      expect(parseConnectionThing(buildConnectionThing(fields))).toEqual(fields);
    }
  );

  it('rejects what the form cannot show', () => {
    expect(parseConnectionThing({ ...buildConnectionThing(mqttFields()), actions: {} })).toBeNull();
    expect(parseConnectionThing({ id: 'urn:dev:sensor', properties: {} })).toBeNull();
    expect(parseConnectionThing({ id: 'urn:connections:nats:x', properties: { subject: { type: 'string' } } })).toBeNull();
  });
});

describe('connectionFormIssue', () => {
  it('accepts complete forms', () => {
    expect(connectionFormIssue(mqttFields())).toBeNull();
    expect(connectionFormIssue(kafkaFields())).toBeNull();
    expect(connectionFormIssue(natsFields())).toBeNull();
  });

  it('explains what is missing or wrong', () => {
    expect(connectionFormIssue({ ...mqttFields(), mqtt: { urls: [{ protocol: 'tcp', host: 'b' }], topics: ['a/#/b'] } })).toMatch(/not a valid MQTT topic/);
    const badPort = kafkaFields();
    badPort.kafka.addresses[0].port = '70000';
    expect(connectionFormIssue(badPort)).toMatch(/between 1 and 65535/);
    expect(connectionFormIssue({ ...natsFields(), settings: natsFields().settings.slice(0, 1) })).toMatch(/needs the setting "subject"/);
    expect(connectionFormIssue({ ...natsFields(), settings: [...natsFields().settings, { key: 'subject', type: 'string', value: 'x' }] })).toMatch(/defined twice/);
    expect(connectionFormIssue({ ...mqttFields(), settings: [{ key: 'topics', type: 'array', value: '[]' }] })).toMatch(/filled by the form/);
    expect(connectionFormIssue({ ...natsFields(), settings: [{ key: 'urls', type: 'array', value: '"x"' }] })).toMatch(/JSON array/);
    expect(connectionFormIssue({ ...mqttFields(), input: 'amqp:0' })).toMatch(/lowercase letters/);
  });
});

describe('jsonIssue', () => {
  it('checks the JSON as the orchestrator will', () => {
    expect(jsonIssue('{')).toMatch(/not valid JSON/);
    expect(jsonIssue('{"id": "urn:dev:x", "properties": {}}')).toMatch(/urn:connections/);
    expect(jsonIssue('{"id": "urn:connections:http_server:api"}')).toMatch(/properties/);
    expect(jsonIssue('{"id": "urn:connections:http_server:api", "properties": {}}')).toBeNull();
  });
});
