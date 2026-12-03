// Type-only imports: this adapter stays free of Grafana runtime code, so it can be unit tested
import type {
  InferencePipelineStatus,
  PropertyMapping,
  StaticValue,
  TargetEvent,
} from 'services/inferencePipelinesService';
import type { StateWrapper } from 'services/thingService';
import type { WoTThing } from 'types/wot.types';
import { ROUTES } from 'app-constants';
import { prefixRoute } from 'utils/utils.routing';

/**
 * Every inference pipeline is a Thing of the pipelines API. Its Thing Description (TD) holds the whole
 * configuration as read-only `const` properties, which this module reads without ever throwing: the TD may
 * come from older pipelines or from other clients, and `links` and similar fields may be null.
 */

export const PIPELINE_THING_TYPE = 'InferencePipeline';
export const PIPELINE_ID_PREFIX = 'urn:inference-pipelines:';
export const PIPELINE_TD_CONTEXT = 'https://www.w3.org/2022/wot/td/v1.1';

/** Properties of the TD that hold the configuration; the API generates them and ignores anything else inside them. */
export const PIPELINE_CONFIG_PROPERTIES = [
  'cron_expression',
  'ml_model',
  'source_things',
  'static_inputs',
  'target_events',
  'status',
] as const;

/** Name of the CronJob of a pipeline, which is also the end of its Thing id. Same rule as the API. */
export const pipelineSlug = (title: string): string => title.toLowerCase().replace(/ /g, '-');

/** Thing id of a pipeline named `title`. The API rejects a TD whose id differs from this one. */
export const pipelineThingId = (title: string): string => `${PIPELINE_ID_PREFIX}${pipelineSlug(title)}`;

/** Whether an id is a pipeline Thing id; the only thing known about the ids of a selection that spans pages. */
export const isPipelineThingId = (id: unknown): id is string => typeof id === 'string' && id.startsWith(PIPELINE_ID_PREFIX);

const hasPipelineType = (type: unknown): boolean =>
  Array.isArray(type) ? type.includes(PIPELINE_THING_TYPE) : type === PIPELINE_THING_TYPE;

/** Whether a Thing of any list is an inference pipeline: it has the pipeline type and the pipeline id. */
export const isPipelineThing = (thing: Pick<WoTThing, 'id' | '@type'> | null | undefined): boolean =>
  Boolean(thing) && hasPipelineType(thing?.['@type']) && isPipelineThingId(thing?.id);

/**
 * Pipeline id read from a page URL parameter. The router may hand it over percent-encoded or already
 * decoded; the service encodes it, so it is decoded here to avoid encoding it twice.
 */
export const pipelineIdFromRoute = (param: string): string => {
  if (!/%[0-9a-f]{2}/i.test(param)) {
    return param;
  }
  try {
    return decodeURIComponent(param);
  } catch {
    return param;
  }
};

/** Query param of the new pipeline URL naming the deployed model the form opens with. */
export const PRESELECTED_DEPLOYMENT_PARAM = 'deployment';
/** Query param of the new pipeline URL naming the pipeline (Thing id) to copy. */
export const COPY_FROM_PARAM = 'copyFrom';

/** Page URLs of the Inference resources, shared by the pipelines and models pages. */
export const mlUrls = {
  pipelinesList: () => prefixRoute(ROUTES.Inference),
  /** `deployedModelName` is the value of the form's "Deployed model" option to preselect. */
  newPipeline: (deployedModelName?: string) =>
    prefixRoute(`${ROUTES.InferencePipelines}/new`) +
    (deployedModelName ? `?${PRESELECTED_DEPLOYMENT_PARAM}=${encodeURIComponent(deployedModelName)}` : ''),
  /** The new pipeline form filled with a copy of the pipeline `thingId`. */
  duplicatePipeline: (thingId: string) =>
    `${prefixRoute(`${ROUTES.InferencePipelines}/new`)}?${COPY_FROM_PARAM}=${encodeURIComponent(thingId)}`,
  pipelineDetails: (thingId: string) => prefixRoute(`${ROUTES.InferencePipelines}/${encodeURIComponent(thingId)}`),
  editPipeline: (thingId: string) => prefixRoute(`${ROUTES.InferencePipelines}/${encodeURIComponent(thingId)}/edit`),
  models: () => prefixRoute(ROUTES.Models),
};

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A static input value the API accepts: text, boolean or a finite number (JSON cannot hold NaN or Infinity). */
export const isStaticValue = (value: unknown): value is StaticValue =>
  typeof value === 'string' || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value));

export const isPropertyMapping = (value: unknown): value is PropertyMapping =>
  isRecord(value) && typeof value.property === 'string' && typeof value.mapping_key === 'string';

export const isTargetEvent = (value: unknown): value is TargetEvent =>
  isRecord(value) && typeof value.topic === 'string' && typeof value.event_type === 'string';

/** `const` of a property of the TD, or undefined when the property or its const is missing or malformed. */
export const propertyConst = (thing: unknown, propertyName: string): unknown => {
  const properties = isRecord(thing) ? thing.properties : undefined;
  const property = isRecord(properties) ? properties[propertyName] : undefined;
  return isRecord(property) ? property.const : undefined;
};

/** Configuration of a pipeline as read from its TD. Whatever is missing or malformed falls back to empty. */
export interface PipelineConfig {
  /** Thing id. */
  id: string;
  name: string;
  status: InferencePipelineStatus;
  cron: string;
  mlModel: string;
  /** Thing id → properties read from that Thing on every run. */
  sourceThings: Record<string, PropertyMapping[]>;
  /** Model input name → fixed value. */
  staticInputs: Record<string, StaticValue>;
  targetEvents: TargetEvent[];
}

/** Reads the configuration of a pipeline from the `const` of its properties; never throws on a malformed TD. */
export function pipelineFromThing(thing: WoTThing | null | undefined): PipelineConfig {
  const cron = propertyConst(thing, 'cron_expression');
  const mlModel = propertyConst(thing, 'ml_model');
  const sourceThings = propertyConst(thing, 'source_things');
  const staticInputs = propertyConst(thing, 'static_inputs');
  const targetEvents = propertyConst(thing, 'target_events');

  return {
    id: typeof thing?.id === 'string' ? thing.id : '',
    name: typeof thing?.title === 'string' ? thing.title : '',
    status: propertyConst(thing, 'status') === 'paused' ? 'paused' : 'active',
    cron: typeof cron === 'string' ? cron : '',
    mlModel: typeof mlModel === 'string' ? mlModel : '',
    sourceThings: isRecord(sourceThings)
      ? Object.fromEntries(
          Object.entries(sourceThings).map(([thingId, mappings]) => [
            thingId,
            Array.isArray(mappings) ? mappings.filter(isPropertyMapping) : [],
          ])
        )
      : {},
    staticInputs: isRecord(staticInputs)
      ? (Object.fromEntries(Object.entries(staticInputs).filter(([, value]) => isStaticValue(value))) as Record<string, StaticValue>)
      : {},
    targetEvents: Array.isArray(targetEvents) ? targetEvents.filter(isTargetEvent) : [],
  };
}

/**
 * Pipeline Thing as a card of the list: its TD plus the status and model as tags. The tags exist only in
 * this list view; the TDs of the details are never given invented fields, since edits PUT the whole TD back.
 */
export function pipelineListCard(thing: WoTThing): WoTThing {
  const { status, mlModel } = pipelineFromThing(thing);
  return { ...thing, tags: [status, mlModel].filter(Boolean) };
}

/**
 * Thing state of a pipeline: the six configuration properties are their `const` values, read at `fetchedAt`,
 * and any other property (added by people to the Thing) has the state `realState` reports for it.
 */
export function buildPipelineThingState(thing: WoTThing, fetchedAt: string, realState?: StateWrapper): StateWrapper {
  const config = pipelineFromThing(thing);
  const configValues: Record<(typeof PIPELINE_CONFIG_PROPERTIES)[number], unknown> = {
    cron_expression: config.cron,
    ml_model: config.mlModel,
    source_things: config.sourceThings,
    static_inputs: config.staticInputs,
    target_events: config.targetEvents,
    status: config.status,
  };
  const data: Record<string, unknown> = { ...(isRecord(realState?.data) ? realState?.data : {}) };
  for (const [propertyName, value] of Object.entries(configValues)) {
    data[propertyName] = { value, lastUpdate: fetchedAt };
  }
  return { meta: { isUpdating: false, lastUpdate: fetchedAt }, data };
}
