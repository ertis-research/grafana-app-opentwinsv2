import type { WoTThing } from 'types/wot.types';
import { BaseApiClient } from './baseClient';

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

/**
 * Fixed model input, sent on every run with its JSON type (`"1"` stays text, `1` stays a number).
 * The API also rejects `null`, NaN, Infinity, lists and objects.
 */
export type StaticValue = string | number | boolean;

export type InferencePipelineStatus = 'active' | 'paused';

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

/** Pagination block of `GET /api/v1/pipelines` (same shape as kMLOps). `total_items` counts only matches of `search`. */
export interface PipelinePagination {
  total_items: number;
  total_pages: number;
  current_page: number;
  page_size: number;
  has_next: boolean;
  has_prev: boolean;
}

/** Raw body of `GET /api/v1/pipelines`: Thing Descriptions built from the database rows (no links or rules). */
export interface PipelineListResponse {
  results: WoTThing[];
  pagination: PipelinePagination;
}

/** One page of pipeline Thing Descriptions with the pagination in camelCase. `totalPages` is 0 when nothing matches. */
export interface PaginatedPipelines {
  items: WoTThing[];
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
 * Every pipeline is a Thing: the API receives and answers Thing Descriptions whose configuration lives in
 * `properties.*.const`. It is reached through the `inference-pipelines-api` plugin route.
 *
 * The id of the paths is the Thing id (`urn:inference-pipelines:<name>`), percent-encoded here.
 * Failures are never shown as a Grafana alert: the callers report them in their page.
 */
class InferencePipelinesService extends BaseApiClient {
  constructor() {
    super('inference-pipelines-api');
  }

  /** Base path; the API has no trailing slash. */
  API_V1 = '/api/v1/pipelines';

  private pipelinePath(thingId: string): string {
    return `${this.API_V1}/${encodeURIComponent(thingId)}`;
  }

  /** Creates a pipeline from its Thing Description; answers with the saved one. */
  createPipeline(thing: WoTThing, signal?: AbortSignal) {
    return this.request<WoTThing>('POST', this.API_V1, thing, undefined, undefined, signal, false);
  }

  /** Creates the pipeline, or replaces its configuration if it exists. The id of the body must be `thingId`. */
  putPipeline(thingId: string, thing: WoTThing, signal?: AbortSignal) {
    return this.request<WoTThing>('PUT', this.pipelinePath(thingId), thing, undefined, undefined, signal, false);
  }

  /**
   * One page of pipelines (`page` is 1-based; `pageSize` 10 by default, 100 at most) with the totals of the
   * matches of `search`.
   */
  async listPipelines(
    params?: { page?: number; pageSize?: number; search?: string },
    signal?: AbortSignal
  ): Promise<PaginatedPipelines> {
    const response = await this.get<PipelineListResponse>(this.API_V1, params, undefined, signal, false);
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

  /** The stored Thing Description, links and rules included. 404 when the id is not a pipeline. */
  getPipeline(thingId: string, signal?: AbortSignal) {
    return this.get<WoTThing>(this.pipelinePath(thingId), undefined, undefined, signal, false);
  }

  /** Deletes the CronJob, the pipeline Thing and the row (204, no body). */
  deletePipeline(thingId: string) {
    return this.request<void>('DELETE', this.pipelinePath(thingId), undefined, undefined, undefined, undefined, false);
  }

  /**
   * Pauses or resumes the pipeline. It takes about 11 seconds, because the Things service is slow to update an
   * existing Thing. Answers with the updated Thing Description.
   */
  updateStatus(thingId: string, status: InferencePipelineStatus) {
    return this.request<WoTThing>('PATCH', this.pipelinePath(thingId), { status }, undefined, undefined, undefined, false);
  }

  /** Runs the pipeline once now, whether it is active or paused. */
  startRun(thingId: string) {
    return this.request<PipelineTriggerResponse>('POST', `${this.pipelinePath(thingId)}/runs`, undefined, undefined, undefined, undefined, false);
  }

  /** Recent Jobs of the pipeline, newest first. */
  getRuns(thingId: string, signal?: AbortSignal) {
    return this.get<PipelineExecution[]>(`${this.pipelinePath(thingId)}/runs`, undefined, undefined, signal, false);
  }
}

export const inferencePipelinesService = new InferencePipelinesService();
