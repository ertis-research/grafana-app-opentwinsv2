import type { AutomationCreate, PropertyMapping, TargetEvent } from 'services/inferencePipelinesService';

/*
 * Values and validation of the pipeline creation form, kept apart from the form UI so they can be unit tested.
 */

/**
 * The name is also the Kubernetes CronJob name: DNS-1123 label, at most 52 characters for CronJobs.
 * The hyphen is escaped because browsers compile the input `pattern` with the `v` flag, which requires it.
 */
export const PIPELINE_NAME_PATTERN = /^[a-z0-9]([a-z0-9\-]{0,50}[a-z0-9])?$/;
/** Standard cron: five fields separated by spaces. */
export const CRON_PATTERN = /^\S+(\s+\S+){4}$/;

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

export interface SourceThingFields {
  thingId: string;
  /** Title shown in the Thing selector, which loads its options on demand (not sent to the backend). */
  thingLabel?: string;
  mappings: PropertyMapping[];
}

/** Values of the pipeline form, as kept in the scene `jsonForm`. */
export interface PipelineFormFields {
  name: string;
  cron: string;
  model: string;
  sourceThings: SourceThingFields[];
  targetEvents: TargetEvent[];
}

/**
 * Validates the form and turns it into the backend payload. Throws an Error explaining the first
 * problem, checking what the browser validation cannot (duplicates between rows).
 */
/** Whether every required field is filled and valid, i.e. the pipeline can be submitted. */
export function isPipelineFormComplete(fields: PipelineFormFields): boolean {
  try {
    buildPipelinePayload(fields);
    return true;
  } catch {
    return false;
  }
}

export function buildPipelinePayload(fields: PipelineFormFields): AutomationCreate {
  const name = fields.name?.trim() ?? '';
  if (!PIPELINE_NAME_PATTERN.test(name)) {
    throw new Error('The name must have lowercase letters, digits and hyphens only (at most 52), starting and ending with a letter or digit.');
  }
  const cron = fields.cron?.trim() ?? '';
  if (!CRON_PATTERN.test(cron)) {
    throw new Error('The schedule must be a cron expression with five fields, e.g. */5 * * * *.');
  }
  if (!fields.model) {
    throw new Error('Select the deployed model that makes the predictions.');
  }

  // Inputs from Things are optional: the backend accepts no source Things, and the model then runs with an empty input
  const sourceThings = fields.sourceThings ?? [];
  const source_things: Record<string, PropertyMapping[]> = {};
  const usedMappingKeys = new Set<string>();
  for (const source of sourceThings) {
    if (!source.thingId) {
      throw new Error('Select the Thing of every input.');
    }
    if (source_things[source.thingId]) {
      throw new Error(`The Thing ${source.thingId} is added twice: put all its properties in the same input.`);
    }
    const mappings = source.mappings.map((mapping) => ({ property: mapping.property.trim(), mapping_key: mapping.mapping_key.trim() }));
    if (mappings.length === 0 || mappings.some((mapping) => !mapping.property || !mapping.mapping_key)) {
      throw new Error(`Complete the properties of ${source.thingId}: each one needs the property and the model input it feeds.`);
    }
    for (const { mapping_key } of mappings) {
      // The worker builds the model input as { mapping_key: value }, so a repeated key would hide a value
      if (usedMappingKeys.has(mapping_key)) {
        throw new Error(`The model input "${mapping_key}" is used twice.`);
      }
      usedMappingKeys.add(mapping_key);
    }
    source_things[source.thingId] = mappings;
  }

  const target_events = (fields.targetEvents ?? []).map((event) => ({ topic: event.topic.trim(), event_type: event.event_type.trim() }));
  if (target_events.length === 0 || target_events.some((event) => !event.topic || !event.event_type)) {
    throw new Error('Add at least one output event, with its Kafka topic and event type.');
  }

  return { name, cron_expression: cron, ml_model: fields.model, source_things, target_events };
}
