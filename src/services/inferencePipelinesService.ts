import { BaseApiClient } from "./baseClient";

/** One Thing property fed into the model, under the input name the model expects (`mapping_key`). */
export interface PropertyMapping {
  property: string;
  mapping_key: string;
}

/** Kafka topic where the worker publishes the prediction as a CloudEvent of type `event_type`. */
export interface TargetEvent {
  topic: string;
  event_type: string;
}

export type InferencePipelineStatus = 'active' | 'paused';

export interface AutomationCreate {
  name: string;
  cron_expression: string;
  /** Thing id → properties read from that Thing on every run. */
  source_things: Record<string, PropertyMapping[]>;
  ml_model: string;
  target_events: TargetEvent[];
}

/** Pipeline as returned by the backend (`AutomationResponse`). */
export interface InferencePipeline {
  id: number;
  name: string;
  status: InferencePipelineStatus;
  /**
   * The backend declares the schedule as `cron_expression` with the alias `cron`, and FastAPI serializes
   * responses by alias, so it normally arrives as `cron`. Read it with `getPipelineCron` (pipelineThing.ts).
   */
  cron?: string;
  cron_expression?: string;
  source_things: Record<string, PropertyMapping[]>;
  ml_model: string;
  target_events: TargetEvent[];
}

export type PipelineExecutionStatus = 'succeeded' | 'failed' | 'running';

/** A Kubernetes Job run by the pipeline's CronJob, or launched by hand with "Run now". */
export interface PipelineExecution {
  name: string;
  status: PipelineExecutionStatus;
  start_time: string | null;
  completion_time: string | null;
}

export interface PipelineTriggerResponse {
  message: string;
  job_name: string;
}

/** Largest page the backend accepts. */
const MAX_PAGE_SIZE = 100;

/**
 * Client of the inference pipelines service (opentwinsv2-inference-pipelines), which runs ML models
 * on Thing properties on a schedule and publishes their predictions to Kafka.
 * The backend still names pipelines "automations" (`/api/v1/automations`) and is reached through the
 * `inference-pipelines-api` plugin route. Things are not listed here: use `thingService` (OpenTwins API).
 */
class InferencePipelinesService extends BaseApiClient {
  constructor() {
    super('inference-pipelines-api');
  }

  API_V1 = '/api/v1/automations';

  createAutomation(payload: AutomationCreate) {
    return this.post<InferencePipeline>(`${this.API_V1}/`, payload);
  }

  /**
   * One page of pipelines. The backend pages with `pageSize` 10 by default (100 at most) and does not
   * return the total, so callers that need every pipeline should use {@link listAllAutomations}.
   * Failures are not shown as a Grafana alert: callers report them.
   */
  listAutomations(params?: { page?: number; pageSize?: number; search?: string }, signal?: AbortSignal) {
    return this.get<InferencePipeline[]>(`${this.API_V1}/`, params, undefined, signal, false);
  }

  /** Every pipeline whose name contains `search`, requesting the largest pages until a short one arrives. */
  async listAllAutomations(search?: string, signal?: AbortSignal): Promise<InferencePipeline[]> {
    const pipelines: InferencePipeline[] = [];
    for (let page = 1; ; page++) {
      const pageItems = await this.listAutomations({ page, pageSize: MAX_PAGE_SIZE, search: search || undefined }, signal);
      pipelines.push(...pageItems);
      if (pageItems.length < MAX_PAGE_SIZE) {
        return pipelines;
      }
    }
  }

  getAutomation(id: number, signal?: AbortSignal) {
    return this.get<InferencePipeline>(`${this.API_V1}/${id}`, undefined, undefined, signal, false);
  }

  deleteAutomation(id: number) {
    return this.delete(`${this.API_V1}/${id}`);
  }

  updateStatus(id: number, status: InferencePipelineStatus) {
    return this.request<{ status: InferencePipelineStatus }>('PATCH', `${this.API_V1}/${id}/status`, { status });
  }

  triggerAutomation(id: number) {
    return this.post<PipelineTriggerResponse>(`${this.API_V1}/${id}/trigger`);
  }

  getExecutions(id: number, signal?: AbortSignal) {
    return this.get<PipelineExecution[]>(`${this.API_V1}/${id}/executions`, undefined, undefined, signal, false);
  }
}

export const inferencePipelinesService = new InferencePipelinesService();
