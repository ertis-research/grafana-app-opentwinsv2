import type {
  InferencePipelineStatus,
  PropertyMapping,
  StaticValue,
  TargetEvent,
} from 'services/inferencePipelinesService';
import type { WoTThing } from 'types/wot.types';
import {
  isPropertyMapping,
  isRecord,
  isStaticValue,
  isTargetEvent,
  PIPELINE_CONFIG_PROPERTIES,
  PIPELINE_TD_CONTEXT,
  PIPELINE_THING_TYPE,
  pipelineFromThing,
  pipelineSlug,
  pipelineThingId,
  propertyConst,
} from '../pipelineThing';

/*
 * Values, Thing Description mapping and validation of the pipeline form, kept apart from the form UI so they
 * can be unit tested. The pipelines API receives a pipeline as a TD: `id`, `title` and the `const` of the
 * configuration properties. Everything else in the TD (links, rules, subscriptions, other properties) is
 * "extra content": the API keeps it, so the form carries it along untouched.
 */

/** Kubernetes CronJob names are DNS-1123 labels. */
const PIPELINE_SLUG_PATTERN = /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/;
/** 52 leaves room for the suffix Kubernetes appends to the Jobs it creates. */
export const PIPELINE_SLUG_MAX_LENGTH = 52;
/** Standard cron: five fields separated by spaces. */
export const CRON_PATTERN = /^\S+(\s+\S+){4}$/;
export const DEFAULT_CRON = '*/5 * * * *';

export interface CronPreset {
  label: string;
  cron: string;
  /** Sentence completing "Runs …". */
  description: string;
}

/** Usual schedules offered as one click; anything else is written as a custom cron expression. */
export const CRON_PRESETS: CronPreset[] = [
  { label: 'Every minute', cron: '* * * * *', description: 'every minute' },
  { label: '5 min', cron: '*/5 * * * *', description: 'every 5 minutes' },
  { label: '15 min', cron: '*/15 * * * *', description: 'every 15 minutes' },
  { label: 'Hourly', cron: '0 * * * *', description: 'every hour, on the hour' },
  { label: 'Daily', cron: '0 0 * * *', description: 'every day at midnight (UTC)' },
];

const normalizeCron = (cron: string) => cron.trim().split(/\s+/).join(' ');

/** Preset matching a cron expression, ignoring extra spaces. */
export const findCronPreset = (cron: string): CronPreset | undefined =>
  CRON_PRESETS.find((preset) => preset.cron === normalizeCron(cron));

/** Human-readable schedule for the form and its preview. */
export function describeCron(cron: string): string {
  if (!cron.trim()) {
    return 'No schedule yet';
  }
  const preset = findCronPreset(cron);
  if (preset) {
    return `Runs ${preset.description}`;
  }
  return CRON_PATTERN.test(cron.trim()) ? `Custom schedule: ${normalizeCron(cron)}` : 'Incomplete cron expression';
}

/**
 * Pipeline description with its cron expression in words. The API writes descriptions such as
 * "Runs the model m on schedule * * * * *."; a usual schedule reads "Runs the model m every minute." instead.
 * Custom expressions and descriptions written by people are returned unchanged.
 */
export function humanizePipelineDescription(description: string, cron: string): string {
  const preset = cron.trim() ? findCronPreset(cron) : undefined;
  if (!preset) {
    return description;
  }
  const rawSchedule = `on schedule ${cron.trim()}`;
  const index = description.indexOf(rawSchedule);
  return index === -1
    ? description
    : `${description.slice(0, index)}${preset.description}${description.slice(index + rawSchedule.length)}`;
}

export interface SourceThingFields {
  thingId: string;
  /** Title shown in the Thing selector, which loads its options on demand (not sent to the backend). */
  thingLabel?: string;
  mappings: PropertyMapping[];
}

export type StaticInputType = 'text' | 'number' | 'boolean';

/** A fixed model input. The value is kept as typed text and converted by its type when building the TD. */
export interface StaticInputField {
  name: string;
  type: StaticInputType;
  /** `true` or `false` for booleans. */
  value: string;
}

/**
 * Content of the TD that the form has no fields for, as the partial TD the API calls "extras": extra top-level
 * keys (`links`, rules, subscriptions...), `properties` that are not configuration, and the `@type` and
 * `@context` values other than the pipeline ones (as lists).
 */
export type PipelineExtraContent = Record<string, unknown>;

/** Values of the pipeline form, as kept in the scene `jsonForm`. */
export interface PipelineFormFields {
  /** Title of the pipeline; its Thing id derives from it. */
  name: string;
  cron: string;
  model: string;
  sourceThings: SourceThingFields[];
  staticInputs: StaticInputField[];
  targetEvents: TargetEvent[];
  /** Only set when a TD said so (copies keep it, JSON may state it). The API creates pipelines `active`. */
  status?: InferencePipelineStatus;
  extraContent: PipelineExtraContent;
}

export const newMapping = (): PropertyMapping => ({ property: '', mapping_key: '' });
export const newSourceThing = (): SourceThingFields => ({ thingId: '', mappings: [newMapping()] });
export const newTargetEvent = (): TargetEvent => ({ topic: '', event_type: '' });
export const newStaticInput = (): StaticInputField => ({ name: '', type: 'text', value: '' });

export const emptyPipelineFields = (): PipelineFormFields => ({
  name: '',
  cron: DEFAULT_CRON,
  model: '',
  sourceThings: [],
  staticInputs: [],
  targetEvents: [newTargetEvent()],
  extraContent: {},
});

/** Where the form is used; edit and duplicate start from an existing pipeline. */
export type PipelineFormContext =
  | { mode: 'create' }
  | { mode: 'edit'; loaded: WoTThing }
  | { mode: 'duplicate'; source: WoTThing };

/** Context of a form from what it loaded: the pipeline (null while creating from scratch) and how it was opened. */
export function pipelineContextOf(
  loadedThing: WoTThing | null,
  isEdit: boolean,
  isDuplicate: boolean
): PipelineFormContext {
  if (loadedThing && isEdit) {
    return { mode: 'edit', loaded: loadedThing };
  }
  return loadedThing && isDuplicate ? { mode: 'duplicate', source: loadedThing } : { mode: 'create' };
}

// --- Static inputs ------------------------------------------------------------------------------------

const NUMBER_PATTERN = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i;

/**
 * Value of a fixed input by its type, or the reason it does not fit. Text is sent as typed (even empty, which
 * the API allows). Numbers must be finite and, when whole, safe for JavaScript: bigger integers lose digits
 * in the JSON sent to the API.
 */
export function parseStaticInputValue(input: StaticInputField): { value: StaticValue } | { error: string } {
  const label = input.name.trim() || 'fixed value';
  switch (input.type) {
    case 'text':
      return { value: input.value };
    case 'boolean':
      return input.value === 'true' || input.value === 'false'
        ? { value: input.value === 'true' }
        : { error: `Choose true or false for "${label}".` };
    case 'number': {
      const text = input.value.trim();
      const value = Number(text);
      if (!NUMBER_PATTERN.test(text) || !Number.isFinite(value)) {
        return { error: `"${label}" needs a number, e.g. 80 or 0.95.` };
      }
      if (Number.isInteger(value) && Math.abs(value) > Number.MAX_SAFE_INTEGER) {
        return { error: `"${label}" is too large: whole numbers cannot exceed ${Number.MAX_SAFE_INTEGER}.` };
      }
      return { value };
    }
  }
}

const staticInputFromValue = (name: string, value: StaticValue): StaticInputField => {
  if (typeof value === 'boolean') {
    return { name, type: 'boolean', value: String(value) };
  }
  return typeof value === 'number' ? { name, type: 'number', value: String(value) } : { name, type: 'text', value };
};

// --- Extra content ------------------------------------------------------------------------------------

/** Keys of the TD that the API builds itself; the same keys in a body are ignored (but `@type` and `@context` add values). */
const GENERATED_TOP_LEVEL_KEYS = new Set([
  '@context',
  '@type',
  'id',
  'title',
  'description',
  'properties',
  'actions',
  'events',
]);
const OUR_VALUES: Record<'@type' | '@context', string> = {
  '@type': PIPELINE_THING_TYPE,
  '@context': PIPELINE_TD_CONTEXT,
};

const asList = (value: unknown): unknown[] =>
  value === null || value === undefined ? [] : Array.isArray(value) ? value : [value];
/** Deep equality for JSON values; good enough for `@context` entries, whose key order is the author's. */
const sameJson = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * Content of a TD that the API does not generate, which it saves with the Thing. A null counts as absent
 * (the Things service adds `"links": null`).
 */
export function extractExtraContent(thing: Record<string, unknown>): PipelineExtraContent {
  const extras: PipelineExtraContent = {};
  for (const [key, value] of Object.entries(thing)) {
    if (!GENERATED_TOP_LEVEL_KEYS.has(key) && value !== null && value !== undefined) {
      extras[key] = value;
    }
  }
  for (const key of ['@type', '@context'] as const) {
    const added = asList(thing[key]).filter((value) => !sameJson(value, OUR_VALUES[key]));
    if (added.length > 0) {
      extras[key] = added;
    }
  }
  const properties = isRecord(thing.properties) ? thing.properties : {};
  const extraProperties = Object.entries(properties).filter(
    ([name, value]) =>
      !(PIPELINE_CONFIG_PROPERTIES as readonly string[]).includes(name) && value !== null && value !== undefined
  );
  if (extraProperties.length > 0) {
    extras.properties = Object.fromEntries(extraProperties);
  }
  return extras;
}

// --- Fields → TD --------------------------------------------------------------------------------------

/**
 * Thing Description of the form values. It skips the rows that are not complete yet, so the JSON editor can
 * start from a half-filled form; {@link pipelineFieldsIssue} is what stops those from being submitted.
 */
export function buildPipelineThing(fields: PipelineFormFields): WoTThing {
  const name = fields.name.trim();

  const source_things: Record<string, PropertyMapping[]> = {};
  for (const source of fields.sourceThings) {
    const mappings = source.mappings
      .map((mapping) => ({ property: mapping.property.trim(), mapping_key: mapping.mapping_key.trim() }))
      .filter((mapping) => mapping.property && mapping.mapping_key);
    if (source.thingId && mappings.length > 0) {
      source_things[source.thingId] = mappings;
    }
  }

  const static_inputs: Record<string, StaticValue> = {};
  for (const input of fields.staticInputs) {
    const parsed = parseStaticInputValue(input);
    if (input.name.trim() && 'value' in parsed) {
      static_inputs[input.name.trim()] = parsed.value;
    }
  }

  const target_events = fields.targetEvents
    .map((event) => ({ topic: event.topic.trim(), event_type: event.event_type.trim() }))
    .filter((event) => event.topic && event.event_type);

  const {
    '@type': extraTypes,
    '@context': extraContexts,
    properties: extraProperties,
    ...extraTopLevel
  } = fields.extraContent;
  const withOurs = (ours: string, added: unknown) => (asList(added).length > 0 ? [ours, ...asList(added)] : ours);

  return {
    ...extraTopLevel,
    '@context': withOurs(PIPELINE_TD_CONTEXT, extraContexts),
    '@type': withOurs(PIPELINE_THING_TYPE, extraTypes),
    id: pipelineThingId(name),
    title: name,
    properties: {
      ...(isRecord(extraProperties) ? extraProperties : {}),
      cron_expression: { const: fields.cron.trim() },
      ml_model: { const: fields.model },
      source_things: { const: source_things },
      static_inputs: { const: static_inputs },
      target_events: { const: target_events },
      ...(fields.status ? { status: { const: fields.status } } : {}),
    },
  } as WoTThing;
}

// --- TD → fields --------------------------------------------------------------------------------------

const describeJsonType = (value: unknown): string =>
  value === null ? 'null' : Array.isArray(value) ? 'a list' : typeof value;

/**
 * Reads a TD into form values, or says why the form cannot show it. It checks what the API checks: the id must
 * be the one of the title, the three required properties need a well-formed `const`, the optional ones are
 * well-formed when present (an explicit null is rejected), and the extra content has the right shape.
 */
export function readPipelineThing(td: unknown): { fields: PipelineFormFields } | { problem: string } {
  if (!isRecord(td)) {
    return { problem: 'The Thing Description must be a JSON object.' };
  }
  const { id, title, properties } = td;
  if (typeof title !== 'string') {
    return { problem: 'The "title" is the name of the pipeline: write it as text.' };
  }
  if (typeof id !== 'string' || id !== pipelineThingId(title)) {
    return {
      problem: `The "id" must be ${pipelineThingId(title)} for the title "${title}" (its name in lowercase, with hyphens for spaces).`,
    };
  }
  const nameIssue = pipelineNameIssue(title);
  if (nameIssue) {
    return { problem: nameIssue };
  }
  if (!isRecord(properties)) {
    return { problem: 'The Thing Description needs "properties": the configuration of the pipeline.' };
  }

  // A configuration property that is present must have a const, even when it is optional
  const constOf = (name: string, required: boolean): { value: unknown } | { problem: string } => {
    const property = properties[name];
    if (property === undefined && !required) {
      return { value: undefined };
    }
    if (!isRecord(property) || !('const' in property) || property.const === null || property.const === undefined) {
      return { problem: `The property "${name}" needs a "const" with its value.` };
    }
    return { value: property.const };
  };
  const cron = constOf('cron_expression', true);
  const mlModel = constOf('ml_model', true);
  const targetEvents = constOf('target_events', true);
  const sourceThings = constOf('source_things', false);
  const staticInputs = constOf('static_inputs', false);
  const status = constOf('status', false);
  for (const result of [cron, mlModel, targetEvents, sourceThings, staticInputs, status]) {
    if ('problem' in result) {
      return result;
    }
  }
  const values = {
    cron: (cron as { value: unknown }).value,
    mlModel: (mlModel as { value: unknown }).value,
    targetEvents: (targetEvents as { value: unknown }).value,
    sourceThings: (sourceThings as { value: unknown }).value,
    staticInputs: (staticInputs as { value: unknown }).value,
    status: (status as { value: unknown }).value,
  };

  if (typeof values.cron !== 'string') {
    return { problem: '"cron_expression" must be text.' };
  }
  if (typeof values.mlModel !== 'string') {
    return { problem: '"ml_model" must be the text name of a deployed model.' };
  }
  if (!Array.isArray(values.targetEvents) || !values.targetEvents.every(isTargetEvent)) {
    return { problem: '"target_events" must be a list of { "topic", "event_type" } with text values.' };
  }
  if (
    values.sourceThings !== undefined &&
    (!isRecord(values.sourceThings) ||
      !Object.values(values.sourceThings).every(
        (mappings) => Array.isArray(mappings) && mappings.every(isPropertyMapping)
      ))
  ) {
    return {
      problem: '"source_things" must be an object of Thing ids with a list of { "property", "mapping_key" } each.',
    };
  }
  if (
    values.staticInputs !== undefined &&
    (!isRecord(values.staticInputs) ||
      !Object.entries(values.staticInputs).every(([name, value]) => name !== '' && isStaticValue(value)))
  ) {
    return { problem: '"static_inputs" must be an object of named values: text, numbers or true/false.' };
  }
  if (values.status !== undefined && values.status !== 'active' && values.status !== 'paused') {
    return { problem: '"status" must be "active" or "paused".' };
  }

  const extraContent = extractExtraContent(td);
  if ('links' in extraContent && !Array.isArray(extraContent.links)) {
    return { problem: `"links" must be a list, not ${describeJsonType(extraContent.links)}.` };
  }
  for (const [propertyName, property] of Object.entries(
    isRecord(extraContent.properties) ? extraContent.properties : {}
  )) {
    if (!isRecord(property)) {
      return { problem: `The property "${propertyName}" must be an object.` };
    }
  }
  if (!asList(td['@type']).every((type) => typeof type === 'string')) {
    return { problem: '"@type" must be text or a list of text.' };
  }
  if (!asList(td['@context']).every((context) => typeof context === 'string' || isRecord(context))) {
    return { problem: '"@context" must be text, an object or a list of them.' };
  }

  return {
    fields: {
      name: title,
      cron: values.cron,
      model: values.mlModel,
      sourceThings: Object.entries((values.sourceThings ?? {}) as Record<string, PropertyMapping[]>).map(
        ([thingId, mappings]) => ({
          thingId,
          mappings: mappings.map(({ property, mapping_key }) => ({ property, mapping_key })),
        })
      ),
      staticInputs: Object.entries((values.staticInputs ?? {}) as Record<string, StaticValue>).map(([name, value]) =>
        staticInputFromValue(name, value)
      ),
      targetEvents: values.targetEvents.map(({ topic, event_type }) => ({ topic, event_type })),
      status: values.status as InferencePipelineStatus | undefined,
      extraContent,
    },
  };
}

/** Form values for a Thing Description, or null when the form cannot show it (see {@link readPipelineThing}). */
export function pipelineFieldsFromThing(td: unknown): PipelineFormFields | null {
  const result = readPipelineThing(td);
  return 'fields' in result ? result.fields : null;
}

// --- Validation ---------------------------------------------------------------------------------------

/** Why a name cannot be the title of a pipeline, or null. The name is used as it is: trim it before. */
export function pipelineNameIssue(name: string): string | null {
  if (!name) {
    return 'Write a name for the pipeline.';
  }
  const slug = pipelineSlug(name);
  if (slug.length > PIPELINE_SLUG_MAX_LENGTH || !PIPELINE_SLUG_PATTERN.test(slug)) {
    return `The name must become a valid Kubernetes name: letters, digits, spaces and hyphens only, starting and ending with a letter or digit, at most ${PIPELINE_SLUG_MAX_LENGTH} characters once lowercased (it is now "${slug}").`;
  }
  return null;
}

/**
 * First problem that keeps the form values from being submitted, in plain words; null when they are complete.
 * It also checks what only the context knows: an edit cannot change the id of the pipeline, and a copy needs its own.
 */
export function pipelineFieldsIssue(
  fields: PipelineFormFields,
  context: PipelineFormContext = { mode: 'create' }
): string | null {
  const name = fields.name.trim();
  const nameIssue = pipelineNameIssue(name);
  if (nameIssue) {
    return nameIssue;
  }
  const id = pipelineThingId(name);
  if (context.mode === 'edit' && id !== context.loaded.id) {
    return `The name of an existing pipeline can only change in ways that keep its id (capitals, for example): the id is ${context.loaded.id}. To use another name, duplicate the pipeline.`;
  }
  if (context.mode === 'duplicate' && id === context.source.id) {
    return `Choose another name: "${name}" gives the same id as the pipeline being copied (${context.source.id}).`;
  }

  if (!CRON_PATTERN.test(fields.cron.trim())) {
    return 'The schedule must be a cron expression with five fields, e.g. */5 * * * *.';
  }
  if (!fields.model) {
    return 'Select the deployed model that makes the predictions.';
  }

  // Inputs from Things are optional: the backend accepts no source Things, and the model then runs with an empty input
  const usedThings = new Set<string>();
  const usedMappingKeys = new Set<string>();
  for (const source of fields.sourceThings) {
    if (!source.thingId) {
      return 'Select the Thing of every input.';
    }
    if (usedThings.has(source.thingId)) {
      return `The Thing ${source.thingId} is added twice: put all its properties in the same input.`;
    }
    usedThings.add(source.thingId);
    const mappings = source.mappings.map((mapping) => ({
      property: mapping.property.trim(),
      mapping_key: mapping.mapping_key.trim(),
    }));
    if (mappings.length === 0 || mappings.some((mapping) => !mapping.property || !mapping.mapping_key)) {
      return `Complete the properties of ${source.thingId}: each one needs the property and the model input it feeds.`;
    }
    for (const { mapping_key } of mappings) {
      // The worker builds the model input as { mapping_key: value }, so a repeated key would hide a value
      if (usedMappingKeys.has(mapping_key)) {
        return `The model input "${mapping_key}" is used twice.`;
      }
      usedMappingKeys.add(mapping_key);
    }
  }

  const usedStaticNames = new Set<string>();
  for (const input of fields.staticInputs) {
    const inputName = input.name.trim();
    if (!inputName) {
      return 'Every fixed value needs a model input name.';
    }
    if (usedStaticNames.has(inputName)) {
      return `The fixed value "${inputName}" is defined twice.`;
    }
    usedStaticNames.add(inputName);
    if (usedMappingKeys.has(inputName)) {
      return `The model input "${inputName}" already gets its value from a Thing property: a model input gets its value from one place only.`;
    }
    const parsed = parseStaticInputValue(input);
    if ('error' in parsed) {
      return parsed.error;
    }
  }

  // At least one output is a product decision: the API would accept a pipeline that publishes nothing
  if (
    fields.targetEvents.length === 0 ||
    fields.targetEvents.some((event) => !event.topic.trim() || !event.event_type.trim())
  ) {
    return 'Add at least one output event, with its Kafka topic and event type.';
  }
  return context.mode === 'edit' ? removedContentIssue(context.loaded, fields.extraContent) : null;
}

/**
 * What an edit cannot do (the JSON can lose content the form carried): the API keeps whatever the body does not mention, so lists and
 * objects loaded with the pipeline (links, rules...) are removed by sending them empty, but an extra property,
 * a scalar key or an extra `@type` / `@context` value can only be added or replaced, never taken away.
 */
function removedContentIssue(loaded: WoTThing, after: PipelineExtraContent): string | null {
  const before = extractExtraContent(loaded);
  for (const [key, value] of Object.entries(before)) {
    if (key === 'properties') {
      const missingProperty = Object.keys(value as Record<string, unknown>).find(
        (name) => !(name in ((after.properties as object) ?? {}))
      );
      if (missingProperty) {
        return `The property "${missingProperty}" cannot be removed from an existing pipeline: the API only adds or replaces properties.`;
      }
    } else if (key === '@type' || key === '@context') {
      const missingValue = (value as unknown[]).find(
        (added) => !asList(after[key]).some((current) => sameJson(current, added))
      );
      if (missingValue !== undefined) {
        return `The ${key} value ${JSON.stringify(missingValue)} cannot be removed from an existing pipeline: the API only adds ${key} values.`;
      }
    } else if (!(key in after) && !Array.isArray(value) && !isRecord(value)) {
      return `"${key}" cannot be removed from an existing pipeline: only lists and objects can be emptied.`;
    }
  }
  return null;
}

/** Problem of a Thing Description written by hand, checked as the API will; null when it can be sent. */
export function pipelineJsonIssue(
  jsonString: string,
  context: PipelineFormContext = { mode: 'create' }
): string | null {
  let td: unknown;
  try {
    td = JSON.parse(jsonString);
  } catch (error) {
    return `The Thing Description is not valid JSON: ${(error as Error).message}`;
  }
  const result = readPipelineThing(td);
  if ('problem' in result) {
    return result.problem;
  }
  return pipelineFieldsIssue(result.fields, context);
}

// --- Request ------------------------------------------------------------------------------------------

/**
 * Body of an edit (written as JSON or built from the form): the lists and objects loaded with the pipeline and missing now are sent
 * empty (the only way to remove them), and `status` is sent only when it differs from the loaded one, so a
 * pause done meanwhile is not undone.
 */
export function prepareJsonUpdate(json: Record<string, unknown>, loaded: WoTThing): WoTThing {
  const body: Record<string, unknown> = { ...json };
  for (const [key, value] of Object.entries(extractExtraContent(loaded))) {
    if (
      key !== 'properties' &&
      key !== '@type' &&
      key !== '@context' &&
      (body[key] === undefined || body[key] === null)
    ) {
      if (Array.isArray(value)) {
        body[key] = [];
      } else if (isRecord(value)) {
        body[key] = {};
      }
    }
  }
  if (propertyConst(body, 'status') === pipelineFromThing(loaded).status && isRecord(body.properties)) {
    body.properties = Object.fromEntries(Object.entries(body.properties).filter(([name]) => name !== 'status'));
  }
  return body as WoTThing;
}

/** What the form page holds when the user saves. */
export interface PipelineDraft {
  inputMode: 'form' | 'json';
  fields: PipelineFormFields;
  jsonString: string;
}

/** Thing Description to send: the JSON as written, or the form values; an edit goes through {@link prepareJsonUpdate}. */
export function buildPipelineRequest(
  { inputMode, fields, jsonString }: PipelineDraft,
  context: PipelineFormContext
): WoTThing {
  const thing = inputMode === 'json' ? (JSON.parse(jsonString) as WoTThing) : buildPipelineThing(fields);
  return context.mode === 'edit' ? prepareJsonUpdate(thing, context.loaded) : thing;
}
