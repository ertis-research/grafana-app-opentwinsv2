import type { WoTThing } from 'types/wot.types';

/*
 * Values, Thing Description mapping and validation of the connection form, kept apart from the form UI
 * so they can be unit tested.
 *
 * A connection is a Thing whose id is `urn:connections:<input>:<identifier>`, where `<input>` is any
 * Benthos input type. The orchestrator turns the `const` of every property into a key of that input's
 * Benthos configuration (see BenthosConfigParser in opentwinsv2-services), so any input can be configured
 * with free settings; MQTT and Kafka only get dedicated fields.
 */

export const CONNECTION_ID_PREFIX = 'urn:connections:';
export const MQTT_PROTOCOLS = ['tcp', 'ssl', 'tls', 'ws', 'wss', 'mqtt'];
/** Client id the MQTT connections created from the form have always used. */
const DEFAULT_MQTT_CLIENT_ID = 'otv2';
/** Properties that carry the credentials; the orchestrator moves them to a Kubernetes Secret. */
const AUTH_PROPERTIES = ['connectionUser', 'connectionPwd'];
/** Inputs whose credentials the orchestrator knows how to apply. */
export const INPUTS_WITH_AUTH = ['mqtt', 'kafka'];
/** Settings the orchestrator requires for inputs without dedicated fields in the form. */
export const REQUIRED_SETTINGS: Record<string, string[]> = {
  amqp: ['url', 'exchanges'],
  nats: ['urls', 'subject'],
};

/** Benthos input names: lowercase letters, digits and underscores (a colon would break the id). */
const INPUT_NAME_PATTERN = /^[a-z0-9_]+$/;
/** MQTT topic filter: levels separated by "/", "+" as a whole level, "#" only as the last level. */
export const MQTT_TOPIC_PATTERN = /^(?:[^#+]+|\+)(?:\/(?:[^#+]+|\+))*(?:\/#)?$|^#$/;

/** Property types the orchestrator converts into Benthos configuration values. */
export const SETTING_TYPES = ['string', 'integer', 'double', 'boolean', 'array', 'map'] as const;
export type SettingType = (typeof SETTING_TYPES)[number];

/** A free Benthos setting; the value is kept as typed text and converted when building the TD. */
export interface ConnectionSetting {
  key: string;
  type: SettingType;
  value: string;
}

export interface MqttUrl {
  protocol: string;
  host: string;
}

export interface KafkaAddress {
  host: string;
  port: string;
}

export interface ConnectionFormFields {
  /** Benthos input type: 'mqtt', 'kafka' or any other input name. */
  input: string;
  identifier: string;
  title: string;
  auth: { enabled: boolean; username: string; password: string };
  mqtt: { urls: MqttUrl[]; topics: string[] };
  kafka: { addresses: KafkaAddress[]; topics: string[]; consumerGroup: string };
  settings: ConnectionSetting[];
}

export const newMqttUrl = (): MqttUrl => ({ protocol: MQTT_PROTOCOLS[0], host: '' });
export const newKafkaAddress = (): KafkaAddress => ({ host: '', port: '9092' });
export const newSetting = (): ConnectionSetting => ({ key: '', type: 'string', value: '' });

export const emptyConnectionFields = (input = 'mqtt'): ConnectionFormFields => ({
  input,
  identifier: '',
  title: '',
  auth: { enabled: false, username: '', password: '' },
  mqtt: { urls: [newMqttUrl()], topics: [''] },
  kafka: { addresses: [newKafkaAddress()], topics: [''], consumerGroup: '' },
  settings: [],
});

export const supportsAuth = (input: string) => INPUTS_WITH_AUTH.includes(input);

export const connectionThingId = (fields: Pick<ConnectionFormFields, 'input' | 'identifier'>) =>
  `${CONNECTION_ID_PREFIX}${fields.input}:${fields.identifier.trim()}`;

/** Property keys the form fills for an input, which free settings cannot reuse. */
function reservedKeys(input: string): string[] {
  const authKeys = supportsAuth(input) ? AUTH_PROPERTIES : [];
  if (input === 'mqtt') {
    return ['urls', 'topics', ...authKeys];
  }
  if (input === 'kafka') {
    return ['addresses', 'topics', 'consumer_group', ...authKeys];
  }
  return authKeys;
}

/** Converts the typed text of a setting; throws an Error explaining why it does not fit its type. */
export function parseSettingValue(setting: ConnectionSetting): unknown {
  const text = setting.value.trim();
  switch (setting.type) {
    case 'string':
      return setting.value;
    case 'integer':
      if (!/^-?\d+$/.test(text)) {
        throw new Error(`The setting "${setting.key}" must be a whole number.`);
      }
      return Number(text);
    case 'double':
      if (text === '' || Number.isNaN(Number(text))) {
        throw new Error(`The setting "${setting.key}" must be a number.`);
      }
      return Number(text);
    case 'boolean':
      if (text !== 'true' && text !== 'false') {
        throw new Error(`The setting "${setting.key}" must be true or false.`);
      }
      return text === 'true';
    case 'array':
    case 'map': {
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error(`The setting "${setting.key}" must be written as JSON.`);
      }
      const isArray = Array.isArray(parsed);
      if (setting.type === 'array' ? !isArray : isArray || parsed === null || typeof parsed !== 'object') {
        throw new Error(`The setting "${setting.key}" must be a JSON ${setting.type === 'array' ? 'array, e.g. ["a", "b"]' : 'object, e.g. {"key": "value"}'}.`);
      }
      return parsed;
    }
  }
}

const property = (type: SettingType, value: unknown) => ({ type, const: value, readOnly: true });

/** Thing Description sent to the connections service. Expects fields without {@link connectionFormIssue}. */
export function buildConnectionThing(fields: ConnectionFormFields): WoTThing {
  const properties: Record<string, ReturnType<typeof property>> = {};

  if (fields.input === 'mqtt') {
    properties.urls = property('array', fields.mqtt.urls.map((url) => `${url.protocol}://${url.host.trim()}`));
    properties.topics = property('array', fields.mqtt.topics.map((topic) => topic.trim()));
    if (!fields.settings.some((setting) => setting.key.trim() === 'client_id')) {
      properties.client_id = property('string', DEFAULT_MQTT_CLIENT_ID);
    }
  } else if (fields.input === 'kafka') {
    properties.addresses = property('array', fields.kafka.addresses.map((address) => `${address.host.trim()}:${address.port.trim()}`));
    properties.topics = property('array', fields.kafka.topics.map((topic) => topic.trim()));
    properties.consumer_group = property('string', fields.kafka.consumerGroup.trim());
  }

  fields.settings.forEach((setting) => {
    properties[setting.key.trim()] = property(setting.type, parseSettingValue(setting));
  });

  if (fields.auth.enabled && supportsAuth(fields.input)) {
    properties.connectionUser = property('string', fields.auth.username);
    properties.connectionPwd = property('string', fields.auth.password);
  }

  return {
    '@context': 'https://www.w3.org/2022/wot/td/v1.1',
    id: connectionThingId(fields),
    title: fields.title.trim() || fields.identifier.trim(),
    properties,
  };
}

/** Form setting type for a TD property type, accepting the aliases the orchestrator understands. */
function settingTypeOf(tdType: unknown): SettingType | null {
  switch (tdType) {
    case 'string':
    case 'datetime':
      return 'string';
    case 'integer':
    case 'unsignedint':
      return 'integer';
    case 'double':
    case 'number':
      return 'double';
    case 'boolean':
      return 'boolean';
    case 'array':
      return 'array';
    case 'map':
    case 'class':
    case 'object':
      return 'map';
    default:
      return null;
  }
}

const settingText = (type: SettingType, value: unknown): string =>
  type === 'array' || type === 'map' ? JSON.stringify(value) : String(value);

const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === 'string');

/**
 * Form values for a connection Thing Description, so that switching from the JSON editor back to the
 * form keeps what was written. Returns null when the TD has content the form cannot show.
 */
export function parseConnectionThing(td: unknown): ConnectionFormFields | null {
  if (!td || typeof td !== 'object' || Array.isArray(td)) {
    return null;
  }
  const thing = td as Record<string, any>;
  const idMatch = typeof thing.id === 'string' ? /^urn:connections:([^:]+):(.+)$/.exec(thing.id) : null;
  const unsupportedKeys = Object.keys(thing).filter((key) => !['@context', 'id', 'title', 'properties'].includes(key));
  if (!idMatch || unsupportedKeys.length > 0 || (thing.title !== undefined && typeof thing.title !== 'string')) {
    return null;
  }
  const [, input, identifier] = idMatch;
  const fields = emptyConnectionFields(input);
  fields.identifier = identifier;
  fields.title = thing.title === identifier ? '' : thing.title ?? '';

  const properties: Record<string, any> = thing.properties ?? {};
  const constOf = (key: string) => properties[key]?.const;
  const handledKeys = new Set<string>();

  if (input === 'mqtt' && properties.urls) {
    const urls = constOf('urls');
    if (!isStringArray(urls) || !isStringArray(constOf('topics'))) {
      return null;
    }
    const parsedUrls = urls.map((url) => /^([a-z]+):\/\/(.*)$/.exec(url));
    if (parsedUrls.some((match) => !match || !MQTT_PROTOCOLS.includes(match[1]))) {
      return null;
    }
    fields.mqtt = { urls: parsedUrls.map((match) => ({ protocol: match![1], host: match![2] })), topics: constOf('topics') };
    handledKeys.add('urls').add('topics');
    if (constOf('client_id') === DEFAULT_MQTT_CLIENT_ID) {
      handledKeys.add('client_id');
    }
  }

  if (input === 'kafka' && properties.addresses) {
    const addresses = constOf('addresses');
    if (!isStringArray(addresses) || !isStringArray(constOf('topics')) || typeof constOf('consumer_group') !== 'string') {
      return null;
    }
    fields.kafka = {
      addresses: addresses.map((address) => {
        const portSeparator = address.lastIndexOf(':');
        return portSeparator < 0
          ? { host: address, port: '' }
          : { host: address.slice(0, portSeparator), port: address.slice(portSeparator + 1) };
      }),
      topics: constOf('topics'),
      consumerGroup: constOf('consumer_group'),
    };
    handledKeys.add('addresses').add('topics').add('consumer_group');
  }

  if (supportsAuth(input) && properties.connectionUser) {
    fields.auth = { enabled: true, username: String(constOf('connectionUser') ?? ''), password: String(constOf('connectionPwd') ?? '') };
    handledKeys.add('connectionUser').add('connectionPwd');
  }

  for (const [key, definition] of Object.entries(properties)) {
    if (handledKeys.has(key)) {
      continue;
    }
    const type = settingTypeOf(definition?.type);
    if (!type || definition?.const === undefined) {
      return null;
    }
    fields.settings.push({ key, type, value: settingText(type, definition.const) });
  }
  return fields;
}

/** First problem that keeps the form from being submitted, in plain words; null when it is complete. */
export function connectionFormIssue(fields: ConnectionFormFields): string | null {
  const input = fields.input.trim();
  if (!input) {
    return 'Write the name of the Benthos input.';
  }
  if (!INPUT_NAME_PATTERN.test(input)) {
    return 'The input name can only have lowercase letters, digits and underscores, e.g. amqp_0_9.';
  }
  if (!fields.identifier.trim()) {
    return 'Write an identifier for the connection.';
  }
  if (/\s/.test(fields.identifier.trim())) {
    return 'The identifier cannot contain spaces.';
  }

  if (input === 'mqtt') {
    if (fields.mqtt.urls.length === 0 || fields.mqtt.urls.some((url) => !url.host.trim())) {
      return 'Complete the address of every MQTT broker URL.';
    }
    const invalidTopic = fields.mqtt.topics.find((topic) => !MQTT_TOPIC_PATTERN.test(topic.trim()));
    if (fields.mqtt.topics.length === 0 || invalidTopic !== undefined) {
      return invalidTopic ? `"${invalidTopic}" is not a valid MQTT topic.` : 'Add at least one MQTT topic.';
    }
  }

  if (input === 'kafka') {
    if (fields.kafka.addresses.length === 0 || fields.kafka.addresses.some((address) => !address.host.trim())) {
      return 'Complete the host of every Kafka broker address.';
    }
    const invalidPort = fields.kafka.addresses.find((address) => {
      const port = Number(address.port);
      return !/^\d+$/.test(address.port.trim()) || port < 1 || port > 65535;
    });
    if (invalidPort) {
      return `The port of ${invalidPort.host.trim()} must be a number between 1 and 65535.`;
    }
    if (fields.kafka.topics.length === 0 || fields.kafka.topics.some((topic) => !topic.trim())) {
      return 'Complete every Kafka topic.';
    }
    if (!fields.kafka.consumerGroup.trim()) {
      return 'Write the Kafka consumer group.';
    }
  }

  const reserved = reservedKeys(input);
  const usedKeys = new Set<string>();
  for (const setting of fields.settings) {
    const key = setting.key.trim();
    if (!key) {
      return 'Every setting needs a name.';
    }
    if (reserved.includes(key)) {
      return `The setting "${key}" is filled by the form: use its field instead.`;
    }
    if (usedKeys.has(key)) {
      return `The setting "${key}" is defined twice.`;
    }
    usedKeys.add(key);
    try {
      parseSettingValue(setting);
    } catch (error) {
      return (error as Error).message;
    }
  }

  const missingSetting = (REQUIRED_SETTINGS[input] ?? []).find((key) => !usedKeys.has(key));
  if (missingSetting) {
    return `The ${input} input needs the setting "${missingSetting}".`;
  }

  if (fields.auth.enabled && supportsAuth(input) && (!fields.auth.username || !fields.auth.password)) {
    return 'Write the username and password, or turn authentication off.';
  }
  return null;
}

/** Problem of a Thing Description written by hand, checked as the orchestrator will; null when it can be sent. */
export function jsonIssue(jsonString: string): string | null {
  let td: unknown;
  try {
    td = JSON.parse(jsonString);
  } catch (error) {
    return `The Thing Description is not valid JSON: ${(error as Error).message}`;
  }
  if (!td || typeof td !== 'object' || Array.isArray(td)) {
    return 'The Thing Description must be a JSON object.';
  }
  const { id, properties } = td as Record<string, unknown>;
  if (typeof id !== 'string' || !/^urn:connections:[^:\s]+:\S+/.test(id)) {
    return 'The "id" must have the form urn:connections:<input>:<identifier>, e.g. urn:connections:mqtt:plant-sensors.';
  }
  if (!properties || typeof properties !== 'object' || Array.isArray(properties)) {
    return 'The Thing Description needs "properties": they are the configuration of the Benthos input.';
  }
  return null;
}
