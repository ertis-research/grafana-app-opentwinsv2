// Type-only imports: this adapter stays free of Grafana runtime code, so it can be unit tested
import type { InferencePipeline } from 'services/inferencePipelinesService';
import type { StateWrapper } from 'services/thingService';
import type { WoTThing } from 'types/wot.types';
import { ROUTES } from 'app-constants';
import { prefixRoute } from 'utils/utils.routing';

/**
 * Inference pipelines are Machine Learning Things, but the backend does not assign them a Thing
 * Description yet. Until it does, the UI derives a default TD from the pipeline configuration here,
 * so that switching to the real TD only means replacing this adapter.
 */

export const PIPELINE_THING_TYPE = 'InferencePipeline';
const PIPELINE_ID_PREFIX = 'urn:pipelines:ml:';

/** Thing id of a pipeline; the URLs use the numeric backend id instead. */
export const pipelineThingId = (pipelineId: number): string => `${PIPELINE_ID_PREFIX}${pipelineId}`;

/** Backend id of a pipeline from its Thing id (or from the plain numeric id used in the URL). */
export const parsePipelineId = (thingOrPipelineId: string): number | null => {
  const rawId = thingOrPipelineId.startsWith(PIPELINE_ID_PREFIX)
    ? thingOrPipelineId.slice(PIPELINE_ID_PREFIX.length)
    : thingOrPipelineId;
  return /^\d+$/.test(rawId) ? Number(rawId) : null;
};

/** Query param of the new pipeline URL naming the deployed model the form opens with. */
export const PRESELECTED_DEPLOYMENT_PARAM = 'deployment';

/** Page URLs of the Inference resources, shared by the pipelines and models pages. */
export const mlUrls = {
  pipelinesList: () => prefixRoute(ROUTES.Inference),
  /** `deployedModelName` is the value of the form's "Deployed model" option to preselect. */
  newPipeline: (deployedModelName?: string) =>
    prefixRoute(`${ROUTES.InferencePipelines}/new`) +
    (deployedModelName ? `?${PRESELECTED_DEPLOYMENT_PARAM}=${encodeURIComponent(deployedModelName)}` : ''),
  pipelineDetails: (pipelineId: number) => prefixRoute(`${ROUTES.InferencePipelines}/${pipelineId}`),
  models: () => prefixRoute(ROUTES.Models),
};

/**
 * Schedule of a pipeline. The backend declares it as `cron_expression` with the alias `cron`, and FastAPI
 * serializes responses by alias, so it normally arrives as `cron`.
 */
export const getPipelineCron = (pipeline: InferencePipeline): string => pipeline.cron ?? pipeline.cron_expression ?? '';

/** Default Thing Description of a pipeline (see the note at the top of the file). */
export const buildDefaultPipelineThing = (pipeline: InferencePipeline): WoTThing => {
  const cron = getPipelineCron(pipeline);
  const events = Object.fromEntries(
    pipeline.target_events.map((targetEvent) => [
      targetEvent.event_type,
      {
        title: targetEvent.event_type,
        description: `Prediction of ${pipeline.ml_model}, published as a CloudEvent on the Kafka topic "${targetEvent.topic}".`,
        // Same payload the pipeline worker sends: model outputs and the inputs read from the Things
        data: {
          type: 'object',
          properties: {
            outputs: { type: 'object', description: 'Model predictions, by output name.' },
            inputs: { type: 'object', description: 'Values fed to the model, by mapping key.' },
          },
        },
        forms: [{ href: `kafka://${targetEvent.topic}`, op: 'subscribeevent' }],
      },
    ])
  );

  return {
    '@context': 'https://www.w3.org/2022/wot/td/v1.1',
    '@type': PIPELINE_THING_TYPE,
    id: pipelineThingId(pipeline.id),
    title: pipeline.name,
    description: `Runs the model ${pipeline.ml_model} on schedule ${cron || 'unknown'}.`,
    tags: [pipeline.status, pipeline.ml_model],
    properties: {
      status: { type: 'string', enum: ['active', 'paused'], readOnly: true, description: 'Whether the schedule is running.' },
      cronExpression: { type: 'string', readOnly: true, description: 'Schedule of the pipeline runs (cron syntax).' },
      mlModel: { type: 'string', readOnly: true, description: 'Deployed model that makes the predictions.' },
    },
    actions: {
      trigger: { title: 'Run now', description: 'Runs the pipeline once, outside its schedule.' },
      pause: { title: 'Pause', description: 'Suspends the scheduled runs.' },
      resume: { title: 'Resume', description: 'Resumes the scheduled runs.' },
    },
    events,
  };
};

/** Thing state of the default TD: its properties are the pipeline configuration, read at `fetchedAt`. */
export const buildPipelineThingState = (pipeline: InferencePipeline, fetchedAt: string): StateWrapper => ({
  meta: { isUpdating: false, lastUpdate: fetchedAt },
  data: {
    status: { value: pipeline.status, lastUpdate: fetchedAt },
    cronExpression: { value: getPipelineCron(pipeline), lastUpdate: fetchedAt },
    mlModel: { value: pipeline.ml_model, lastUpdate: fetchedAt },
  },
});
