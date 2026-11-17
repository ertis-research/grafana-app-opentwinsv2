import type { SubscribedEvent, WoTLink, WoTThing } from 'types/wot.types';
import type { ThingRule } from 'pages/things/details/tabs/rules/ruleModel';

/*
 * Values, Thing Description mapping and validation of the Thing form, kept apart from the form UI so
 * they can be unit tested.
 *
 * The Things service (opentwinsv2-services) deserializes the TD with System.Text.Json, which shapes
 * what the form must produce:
 * - "@context" only accepts strings: the otv2 terms are matched by their literal names ("otv2:rules"…).
 * - Every data schema needs "type", and it must be its first key (polymorphic deserialization).
 * - The id must be an absolute URI, or the Thing is never stored. OpenTwins ids are URNs (urn:…).
 * Those errors come back as a bare 500, so they are checked here before sending.
 */

export const TD_CONTEXT = 'https://www.w3.org/2022/wot/td/v1.1';
export const DATA_TYPES = ['string', 'number', 'integer', 'boolean', 'object', 'array'] as const;
export type DataType = (typeof DATA_TYPES)[number];

export const URN_PREFIX = 'urn:';
/**
 * Thing ids are URNs without spaces: `urn:<namespace>:<name>`, the namespace as in RFC 8141 (letters,
 * digits and hyphens, up to 32). A URN is also the absolute URI the Things service requires.
 */
const THING_ID_PATTERN = /^urn:[A-Za-z0-9][A-Za-z0-9-]{0,31}:\S+$/;
const THING_ID_ISSUE = 'must have the form urn:<namespace>:<name>, without spaces, e.g. urn:dev:plant:pump-1.';
const AFFORDANCE_NAME_PATTERN = /^\S+$/;

type JsonObject = Record<string, unknown>;

export interface PropertyFields {
  name: string;
  type: DataType;
  title: string;
  description: string;
  readOnly: boolean;
  observable: boolean;
  unit: string;
  /** Initial state of the property, as typed text (converted to its type when building the TD). */
  defaultValue: string;
  /** Whether the property is computed from the others (`otv2:jsonLogic`) instead of set by the rules. */
  isDerived: boolean;
  /** The `otv2:jsonLogic` expression, as JSON text. */
  derivedLogic: string;
  /** Keys of the property the form does not edit (enum, minimum, forms…), kept as they are. */
  extra: JsonObject;
}

export interface EventFields {
  name: string;
  title: string;
  description: string;
  /** Type of the event data; empty when it has no data. */
  dataType: DataType | '';
  /** Rest of the data schema (nested properties, items…), kept as it is. */
  dataExtra: JsonObject;
  extra: JsonObject;
}

export interface ActionFields {
  name: string;
  title: string;
  description: string;
  inputType: DataType | '';
  inputExtra: JsonObject;
  outputType: DataType | '';
  outputExtra: JsonObject;
  extra: JsonObject;
}

/** A rule of the Thing as the form edits it: the editor may hold a rule that cannot be saved yet. */
export interface RuleFields {
  /** Stable identity of the rule card while its name is being edited (not part of the TD). */
  key: string;
  name: string;
  /** The rule, or null while it cannot be built (invalid JSON). */
  rule: ThingRule | null;
  /** What the rule editor says keeps it from being saved. */
  problems: string[];
}

let ruleKeySeed = 0;
export const newRuleKey = () => `rule-${++ruleKeySeed}`;

export interface ThingFormFields {
  id: string;
  title: string;
  description: string;
  /** `@type`: semantic annotations of the Thing. */
  semanticTypes: string[];
  properties: PropertyFields[];
  events: EventFields[];
  actions: ActionFields[];
  links: WoTLink[];
  subscribedEvents: SubscribedEvent[];
  rules: RuleFields[];
  /** `@context` of a TD read from JSON; the form writes TD 1.1 by default. */
  context: string[];
  /** Top-level keys the form does not edit (security, version, forms…), kept as they are. */
  passthrough: JsonObject;
}

export const emptyThingFields = (): ThingFormFields => ({
  id: '',
  title: '',
  description: '',
  semanticTypes: [],
  properties: [],
  events: [],
  actions: [],
  links: [],
  subscribedEvents: [],
  rules: [],
  context: [TD_CONTEXT],
  passthrough: {},
});

export const newProperty = (): PropertyFields => ({
  name: '',
  type: 'number',
  title: '',
  description: '',
  readOnly: false,
  observable: true,
  unit: '',
  defaultValue: '',
  isDerived: false,
  derivedLogic: '',
  extra: {},
});

export const newEvent = (): EventFields => ({ name: '', title: '', description: '', dataType: 'object', dataExtra: {}, extra: {} });

export const newAction = (): ActionFields => ({
  name: '',
  title: '',
  description: '',
  inputType: '',
  inputExtra: {},
  outputType: '',
  outputExtra: {},
  extra: {},
});

const isObject = (value: unknown): value is JsonObject => typeof value === 'object' && value !== null && !Array.isArray(value);
const isDataType = (value: unknown): value is DataType => DATA_TYPES.includes(value as DataType);

/** Omits empty strings, empty lists and empty objects so the TD only carries what was filled in. */
const compact = (entries: Array<[string, unknown]>): JsonObject =>
  Object.fromEntries(
    entries.filter(([, value]) => {
      if (value === undefined || value === '') {
        return false;
      }
      if (Array.isArray(value)) {
        return value.length > 0;
      }
      return !isObject(value) || Object.keys(value).length > 0;
    })
  );

/** Copy of a data schema with "type" as its first key, recursively, as the Things service requires. */
export function withTypeFirst(schema: unknown): unknown {
  if (Array.isArray(schema)) {
    return schema.map(withTypeFirst);
  }
  if (!isObject(schema)) {
    return schema;
  }
  const { type, ...rest } = schema;
  const ordered: JsonObject = type === undefined ? {} : { type };
  for (const [key, value] of Object.entries(rest)) {
    // Nested schemas: object members, array items and their kin
    if (key === 'properties' && isObject(value)) {
      ordered[key] = Object.fromEntries(Object.entries(value).map(([name, member]) => [name, withTypeFirst(member)]));
    } else if (['items', 'oneOf', 'anyOf', 'allOf'].includes(key)) {
      ordered[key] = withTypeFirst(value);
    } else {
      ordered[key] = value;
    }
  }
  return ordered;
}

/** Converts the typed text of a value to its type; throws an Error explaining why it does not fit. */
export function parseTypedValue(type: DataType, text: string, label: string): unknown {
  const trimmed = text.trim();
  switch (type) {
    case 'string':
      return text;
    case 'integer':
      if (!/^-?\d+$/.test(trimmed)) {
        throw new Error(`${label} must be a whole number.`);
      }
      return Number(trimmed);
    case 'number':
      if (trimmed === '' || Number.isNaN(Number(trimmed))) {
        throw new Error(`${label} must be a number.`);
      }
      return Number(trimmed);
    case 'boolean':
      if (trimmed !== 'true' && trimmed !== 'false') {
        throw new Error(`${label} must be true or false.`);
      }
      return trimmed === 'true';
    case 'object':
    case 'array': {
      let parsed: unknown;
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        throw new Error(`${label} must be written as JSON.`);
      }
      if (type === 'array' ? !Array.isArray(parsed) : !isObject(parsed)) {
        throw new Error(`${label} must be a JSON ${type}.`);
      }
      return parsed;
    }
  }
}

const valueText = (type: DataType, value: unknown): string => (type === 'object' || type === 'array' ? JSON.stringify(value) : String(value));

/** Link without surrounding spaces nor an empty content type; other keys (hreflang…) are kept. */
const cleanLink = ({ rel, href, type, ...rest }: WoTLink): WoTLink => ({
  ...(rel?.trim() ? { rel: rel.trim() } : {}),
  href: href.trim(),
  ...(type?.trim() ? { type: type.trim() } : {}),
  ...rest,
});

/** Subscription without surrounding spaces nor empty optional fields; other keys are kept. */
const cleanSubscription = ({ 'otv2:event': event, 'otv2:type': payloadType, 'otv2:source': sources, ...rest }: SubscribedEvent): SubscribedEvent => ({
  'otv2:event': event.trim(),
  ...(payloadType?.trim() ? { 'otv2:type': payloadType.trim() } : {}),
  ...(sources?.length ? { 'otv2:source': sources } : {}),
  ...rest,
});

const dataSchema = (type: DataType | '', extra: JsonObject) => (type ? withTypeFirst({ type, ...extra }) : undefined);

/** Thing Description sent to the Things service. Expects fields without {@link thingFormIssue}. */
export function buildThingDescription(fields: ThingFormFields): WoTThing {
  const properties = Object.fromEntries(
    fields.properties.map((property) => [
      property.name.trim(),
      withTypeFirst({
        type: property.type,
        ...compact([
          ['title', property.title.trim()],
          ['description', property.description.trim()],
          ['unit', property.unit.trim()],
        ]),
        ...(property.readOnly ? { readOnly: true } : {}),
        ...(property.observable ? { observable: true } : {}),
        ...(property.defaultValue.trim() ? { default: parseTypedValue(property.type, property.defaultValue, property.name) } : {}),
        ...(property.isDerived ? { 'otv2:jsonLogic': JSON.parse(property.derivedLogic) } : {}),
        ...property.extra,
      }),
    ])
  );
  const events = Object.fromEntries(
    fields.events.map((event) => [
      event.name.trim(),
      {
        ...compact([
          ['title', event.title.trim()],
          ['description', event.description.trim()],
          ['data', dataSchema(event.dataType, event.dataExtra)],
        ]),
        ...event.extra,
      },
    ])
  );
  const actions = Object.fromEntries(
    fields.actions.map((action) => [
      action.name.trim(),
      {
        ...compact([
          ['title', action.title.trim()],
          ['description', action.description.trim()],
          ['input', dataSchema(action.inputType, action.inputExtra)],
          ['output', dataSchema(action.outputType, action.outputExtra)],
        ]),
        ...action.extra,
      },
    ])
  );

  return {
    // Always a list of strings: the Things service models it as List<string>
    '@context': fields.context,
    ...compact([
      ['@type', fields.semanticTypes.length === 1 ? fields.semanticTypes[0] : fields.semanticTypes],
      ['id', fields.id.trim()],
      ['title', fields.title.trim()],
      ['description', fields.description.trim()],
      ['properties', properties],
      ['actions', actions],
      ['events', events],
      ['links', fields.links.map(cleanLink)],
      ['otv2:subscribedEvents', fields.subscribedEvents.map(cleanSubscription)],
      ['otv2:rules', Object.fromEntries(fields.rules.filter((rule) => rule.rule).map((rule) => [rule.name.trim(), rule.rule]))],
    ]),
    ...fields.passthrough,
  } as WoTThing;
}

const KNOWN_THING_KEYS = ['@context', '@type', 'id', 'title', 'description', 'properties', 'actions', 'events', 'links', 'otv2:subscribedEvents', 'otv2:rules'];
const KNOWN_PROPERTY_KEYS = ['type', 'title', 'description', 'unit', 'readOnly', 'observable', 'default', 'otv2:jsonLogic'];

const pick = (source: JsonObject, excluded: string[]): JsonObject =>
  Object.fromEntries(Object.entries(source).filter(([key]) => !excluded.includes(key)));
const text = (value: unknown) => (typeof value === 'string' ? value : '');
const asList = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : typeof value === 'string' ? [value] : []);

/** Splits a data schema into the type the form edits and the rest, which is kept as it is. */
function splitSchema(schema: unknown): { type: DataType | ''; extra: JsonObject } | null {
  if (schema === undefined) {
    return { type: '', extra: {} };
  }
  if (!isObject(schema) || !isDataType(schema.type)) {
    return null;
  }
  return { type: schema.type, extra: pick(schema, ['type']) };
}

/**
 * Form values for a Thing Description, keeping everything the form does not edit in `extra` and
 * `passthrough`, so switching from JSON to the form never loses content. Returns null only when the
 * TD has a shape the form cannot hold (e.g. a property without a known type).
 */
export function parseThingDescription(td: unknown): ThingFormFields | null {
  if (!isObject(td)) {
    return null;
  }
  const fields = emptyThingFields();
  const context = asList(td['@context']);
  if (td['@context'] !== undefined && context.length === 0) {
    return null;
  }
  fields.context = context.length > 0 ? context : [TD_CONTEXT];
  fields.id = text(td.id);
  fields.title = text(td.title);
  fields.description = text(td.description);
  fields.semanticTypes = asList(td['@type']);
  fields.passthrough = pick(td, KNOWN_THING_KEYS);

  for (const [name, property] of Object.entries(isObject(td.properties) ? td.properties : {})) {
    if (!isObject(property) || !isDataType(property.type)) {
      return null;
    }
    fields.properties.push({
      name,
      type: property.type,
      title: text(property.title),
      description: text(property.description),
      readOnly: property.readOnly === true,
      observable: property.observable === true,
      unit: text(property.unit),
      defaultValue: property.default === undefined ? '' : valueText(property.type, property.default),
      isDerived: property['otv2:jsonLogic'] !== undefined,
      derivedLogic: property['otv2:jsonLogic'] === undefined ? '' : JSON.stringify(property['otv2:jsonLogic'], null, 2),
      extra: pick(property, KNOWN_PROPERTY_KEYS),
    });
  }

  for (const [name, event] of Object.entries(isObject(td.events) ? td.events : {})) {
    const data = isObject(event) ? splitSchema(event.data) : null;
    if (!isObject(event) || !data) {
      return null;
    }
    fields.events.push({
      name,
      title: text(event.title),
      description: text(event.description),
      dataType: data.type,
      dataExtra: data.extra,
      extra: pick(event, ['title', 'description', 'data']),
    });
  }

  for (const [name, action] of Object.entries(isObject(td.actions) ? td.actions : {})) {
    const input = isObject(action) ? splitSchema(action.input) : null;
    const output = isObject(action) ? splitSchema(action.output) : null;
    if (!isObject(action) || !input || !output) {
      return null;
    }
    fields.actions.push({
      name,
      title: text(action.title),
      description: text(action.description),
      inputType: input.type,
      inputExtra: input.extra,
      outputType: output.type,
      outputExtra: output.extra,
      extra: pick(action, ['title', 'description', 'input', 'output']),
    });
  }

  fields.links = Array.isArray(td.links) ? (td.links as WoTLink[]) : [];
  fields.subscribedEvents = Array.isArray(td['otv2:subscribedEvents']) ? (td['otv2:subscribedEvents'] as SubscribedEvent[]) : [];
  fields.rules = Object.entries(isObject(td['otv2:rules']) ? (td['otv2:rules'] as Record<string, ThingRule>) : {}).map(([name, rule]) => ({
    key: newRuleKey(),
    name,
    rule,
    problems: [],
  }));
  return fields;
}

/** First repeated or empty name among the affordances of one kind, as an issue. */
function namesIssue(kind: string, plural: string, names: string[]): string | null {
  const seen = new Set<string>();
  for (const name of names.map((value) => value.trim())) {
    if (!name) {
      return `Every ${kind} needs a name.`;
    }
    if (!AFFORDANCE_NAME_PATTERN.test(name)) {
      return `The ${kind} name "${name}" cannot contain spaces.`;
    }
    if (seen.has(name)) {
      return `There are two ${plural} called "${name}".`;
    }
    seen.add(name);
  }
  return null;
}

/** First problem that keeps the form from being submitted, in plain words; null when it is complete. */
export function thingFormIssue(fields: ThingFormFields): string | null {
  const id = fields.id.trim();
  if (!id) {
    return 'Write the id of the Thing.';
  }
  if (!THING_ID_PATTERN.test(id)) {
    return `The id ${THING_ID_ISSUE}`;
  }
  const issue =
    namesIssue('property', 'properties', fields.properties.map((property) => property.name)) ??
    namesIssue('event', 'events', fields.events.map((event) => event.name)) ??
    namesIssue('action', 'actions', fields.actions.map((action) => action.name));
  if (issue) {
    return issue;
  }
  for (const link of fields.links) {
    if (!link.rel?.trim() || !link.href.trim()) {
      return 'Every relation needs a relation name and a target.';
    }
  }
  const subscribedEvents = new Set<string>();
  for (const subscription of fields.subscribedEvents) {
    const event = subscription['otv2:event'].trim();
    if (!event) {
      return 'Every subscription needs the name of its event.';
    }
    if (subscribedEvents.has(event)) {
      return `The Thing is subscribed twice to "${event}".`;
    }
    subscribedEvents.add(event);
  }
  const ruleNames = new Set<string>();
  for (const rule of fields.rules) {
    const name = rule.name.trim();
    if (!name) {
      return 'Every rule needs a name.';
    }
    if (ruleNames.has(name)) {
      return `There are two rules called "${name}".`;
    }
    ruleNames.add(name);
    if (!rule.rule) {
      return `Fix the JSON of the rule "${name}".`;
    }
    if (rule.problems.length > 0) {
      return `Rule "${name}": ${rule.problems[0]}`;
    }
  }
  for (const property of fields.properties) {
    try {
      if (property.defaultValue.trim()) {
        parseTypedValue(property.type, property.defaultValue, `The initial value of "${property.name.trim()}"`);
      }
    } catch (error) {
      return (error as Error).message;
    }
    if (property.isDerived) {
      if (!property.derivedLogic.trim()) {
        return `Write the expression that computes "${property.name.trim()}".`;
      }
      try {
        JSON.parse(property.derivedLogic);
      } catch {
        return `The expression of "${property.name.trim()}" must be a JsonLogic expression written as JSON.`;
      }
    }
  }
  return null;
}

/** Problem of a data schema found by {@link schemaIssue}, with where it is. */
function schemaIssue(schema: unknown, path: string): string | null {
  if (!isObject(schema)) {
    return `${path} must be a JSON object.`;
  }
  if (typeof schema.type !== 'string') {
    return `${path} needs a "type".`;
  }
  if (Object.keys(schema)[0] !== 'type') {
    return `In ${path}, "type" must be the first key (the Things service cannot read it otherwise).`;
  }
  const nested: Array<[unknown, string]> = [
    ...Object.entries(isObject(schema.properties) ? schema.properties : {}).map(([name, member]): [unknown, string] => [member, `${path}.properties.${name}`]),
    ...(schema.items !== undefined && !Array.isArray(schema.items) ? [[schema.items, `${path}.items`] as [unknown, string]] : []),
  ];
  for (const [member, memberPath] of nested) {
    const issue = schemaIssue(member, memberPath);
    if (issue) {
      return issue;
    }
  }
  return null;
}

/** Problem of a Thing Description written by hand, checked as the Things service will; null when it can be sent. */
export function thingJsonIssue(jsonString: string): string | null {
  let td: unknown;
  try {
    td = JSON.parse(jsonString);
  } catch (error) {
    return `The Thing Description is not valid JSON: ${(error as Error).message}`;
  }
  if (!isObject(td)) {
    return 'The Thing Description must be a JSON object.';
  }
  if (typeof td.id !== 'string' || !THING_ID_PATTERN.test(td.id)) {
    return `The "id" ${THING_ID_ISSUE}`;
  }
  const context = td['@context'];
  if (context !== undefined && typeof context !== 'string' && !(Array.isArray(context) && context.every((item) => typeof item === 'string'))) {
    return 'The "@context" can only contain strings: the otv2 terms do not need a prefix entry.';
  }
  const checks: Array<[unknown, string]> = [
    ...Object.entries(isObject(td.properties) ? td.properties : {}).map(([name, property]): [unknown, string] => [property, `properties.${name}`]),
    ...Object.entries(isObject(td.events) ? td.events : {})
      .filter(([, event]) => isObject(event) && event.data !== undefined)
      .map(([name, event]): [unknown, string] => [(event as JsonObject).data, `events.${name}.data`]),
    ...Object.entries(isObject(td.actions) ? td.actions : {}).flatMap(([name, action]) =>
      ['input', 'output']
        .filter((key) => isObject(action) && action[key] !== undefined)
        .map((key): [unknown, string] => [(action as JsonObject)[key], `actions.${name}.${key}`])
    ),
  ];
  for (const [schema, path] of checks) {
    const issue = schemaIssue(schema, path);
    if (issue) {
      return issue;
    }
  }
  const subscriptions = td['otv2:subscribedEvents'];
  if (Array.isArray(subscriptions) && subscriptions.some((subscription) => !isObject(subscription) || typeof subscription['otv2:event'] !== 'string')) {
    return 'Every entry of "otv2:subscribedEvents" needs "otv2:event".';
  }
  return null;
}
