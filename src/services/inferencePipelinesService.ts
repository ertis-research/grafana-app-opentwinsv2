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

/** Pagination block of `GET /api/v1/automations/` (same shape as kMLOps). `total_items` counts only matches of `search`. */
export interface AutomationPagination {
  total_items: number;
  total_pages: number;
  current_page: number;
  page_size: number;
  has_next: boolean;
  has_prev: boolean;
}

/** Raw body of `GET /api/v1/automations/`. */
export interface AutomationListResponse {
  results: InferencePipeline[];
  pagination: AutomationPagination;
}

/** One page of pipelines with the pagination in camelCase. `totalPages` is 0 when nothing matches. */
export interface PaginatedPipelines {
  items: InferencePipeline[];
  totalCount: number;
  currentPage: number;
  pageSize: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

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
   * One page of pipelines (`page` is 1-based; `pageSize` 10 by default, 100 at most) with the totals of the
   * matches of `search`.
   * Failures are not shown as a Grafana alert: callers report them.
   */
  async listAutomations(
    params?: { page?: number; pageSize?: number; search?: string },
    signal?: AbortSignal
  ): Promise<PaginatedPipelines> {
    const response = await this.get<AutomationListResponse>(`${this.API_V1}/`, params, undefined, signal, false);
    const items = response.results ?? [];
    const pagination = response.pagination;
    return {
      items,
      totalCount: pagination?.total_items ?? items.length,
      currentPage: pagination?.current_page ?? params?.page ?? 1,
      pageSize: pagination?.page_size ?? params?.pageSize ?? items.length,
      totalPages: pagination?.total_pages ?? 0,
      hasNext: pagination?.has_next ?? false,
      hasPrev: pagination?.has_prev ?? false,
    };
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
