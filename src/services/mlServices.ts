import { BaseApiClient } from "./baseClient";
import { ListItem, PaginatedList } from "pages/listsplitview/ListSplitScene";
import { mapKeys, camelCase } from 'lodash';

/** kMLOps rejects (422) a metrics/history request with more than 100 distinct `keys`. */
const METRIC_HISTORY_MAX_KEYS_PER_REQUEST = 100;

export interface Run extends ListItem{
  runId: string
  status: string
  source: string
  experimentId: string
  uri?: string
  startTime?: number | null
  /** `null` while the run has not finished. */
  endTime?: number | null
  /** Each run carries only the keys it logged: runs of one experiment may have different ones. */
  metrics: Partial<Record<string, number>>
  params: Partial<Record<string, any>>
  tags: Partial<Record<string, string>>
}

/** One value of a metric logged by MLflow during training (kMLOps `.../runs/{run_id}/metrics/history`). */
export interface MetricHistoryPoint {
  /** Training step; for Ludwig it is the epoch. */
  step: number;
  value: number;
  /** Milliseconds since the epoch. */
  timestamp: number;
}

export interface PaginatedModels extends Omit<PaginatedList, 'items'>{
  items: Run[];
}

/** Status of a training as kMLOps reports it with its logs. */
export type TrainingStatus = 'queued' | 'launching_job' | 'training' | 'completed' | 'failed' | 'cancelled';

export interface Experiment extends ListItem{
  experimentName: string
  source: string
  mlflowId?: string
  internalId?: string
  /** kMLOps resolves it for every experiment; unknown strings are tolerated in case kMLOps adds new statuses. */
  status?: TrainingStatus | (string & {})
  /** Why the training failed (or why its cancellation is incomplete), when kMLOps knows. */
  statusReason?: string | null
  /** Creation time as kMLOps reports it. */
  createdAt?: number
  location?: string
  model?: string
  modelName?: string
  config?: Record<string, any>
  csvFilename?: string
  dependencies: string[]
}

export interface PaginatedExperiments extends Omit<PaginatedList, 'items'>{
  items: Experiment[]
}

/** What a cancellation removed (kMLOps `cleanup_cancelled_training`). */
export interface CancelledTrainingCleanup {
  k8sJob: string | null;
  mlflowRuns: string[];
  modelVersions: string[];
  minioObjects: number;
  localRecord: boolean;
}

/** Answer of kMLOps POST /api/mlops/experiments/{name}/cancel. */
export interface CancelTrainingResult {
  message: string;
  experimentName: string;
  trainingId: string;
  status: 'cancelled';
  /** The model had no other versions, so the whole experiment was deleted. */
  experimentDeleted: boolean;
  /** `false` when a cleanup step failed: the training stays `cancelled` and kMLOps retries by itself. */
  cleanupComplete: boolean;
  deleted: CancelledTrainingCleanup;
  /** One message per cleanup step that failed. */
  errors: string[];
}

/** Last log lines of the training of an experiment (kMLOps GET /api/mlops/experiments/{name}/logs). */
export interface TrainingLogs {
  experimentName: string;
  trainingId: string | null;
  jobName: string | null;
  podName: string | null;
  status: TrainingStatus;
  /** Kubernetes phase of the training pod: Pending, Running, Succeeded or Failed. */
  podPhase: string | null;
  /** The last lines as plain text. Not incremental: each response replaces the previous one. */
  logs: string;
  /** `false` when there are no logs to give (`logs` is empty); `reason` says why. */
  available: boolean;
  reason: string | null;
}

class KmlopsService extends BaseApiClient {
  constructor() {
    super('ml-api');
  }
  API_CORE = '/api/core';
  API_MLOPS = '/api/mlops';
  API_BENTLOY = '/api'

  // Core ML API methods
  checkHealth() {
    return this.get<any>(`${this.API_CORE}/healthz`);
  }

  checkDeployStatus(operationId: string) {
    return this.post<any>(`${this.API_CORE}/deploy_status`, { operation_id: operationId });
  }

  // MLOps related methods

  /**
   * Starts a training: multipart with csv_file, config_json (Ludwig configuration), model_type,
   * experiment_name, model_name and dependencies (see kMLOps POST /api/mlops/experiments).
   */
  createExperiment(formData: FormData) {
    return this.requestWithNativeFetch<any>('POST', `${this.API_MLOPS}/experiments`, formData);
  }

  async getExperiments(params?: { page?: number; pageSize?: number; search?: string }, signal?: AbortSignal) {
    const rawResponse = await this.get<any>(`${this.API_MLOPS}/experiments`, params, undefined, signal);
    const mappedItems: Experiment[] = rawResponse.results.map((apiItem: any) => {
      const camelCaseData = mapKeys(apiItem, (value, key) => camelCase(key));
      const { experimentName, ...rest } = camelCaseData;
      return {
        id: experimentName,
        ...rest
      };
    });
    const pagination = rawResponse.pagination ?? {};
    const result: PaginatedList = {
      items: mappedItems,
      totalCount: pagination.total_items ?? mappedItems.length,
      currentPage: pagination.current_page ?? 1,
      pageSize: pagination.page_size ?? params?.pageSize ?? mappedItems.length,
      totalPages: pagination.total_pages ?? 1,
      hasNext: pagination.has_next,
    };
    return result;
  }

  /** @param showErrorAlert `false` when the caller handles a missing experiment itself (e.g. checking whether a name is taken). */
  async getExperiment(experimentName: string, showErrorAlert = true){
    const rawResponse = await this.get<any>(`${this.API_MLOPS}/experiments/${encodeURIComponent(experimentName)}`, undefined, undefined, undefined, showErrorAlert);
    const camelCaseData = mapKeys(rawResponse, (value, key) => camelCase(key));
    return camelCaseData as unknown as Experiment;
  }

  /**
   * Last lines of the log of the training pod of an experiment. It is polled, so failures do not raise a
   * Grafana toast: the caller shows them.
   */
  async getTrainingLogs(experimentName: string, tailLines = 500, signal?: AbortSignal): Promise<TrainingLogs> {
    const raw = await this.get<any>(
      `${this.API_MLOPS}/experiments/${encodeURIComponent(experimentName)}/logs`,
      { tail_lines: tailLines },
      undefined,
      signal,
      false
    );
    return {
      experimentName: raw.experiment_name ?? experimentName,
      trainingId: raw.training_id ?? null,
      jobName: raw.job_name ?? null,
      podName: raw.pod_name ?? null,
      status: raw.status,
      podPhase: raw.pod_phase ?? null,
      logs: typeof raw.logs === 'string' ? raw.logs : '',
      available: Boolean(raw.available),
      reason: raw.reason ?? null,
    };
  }

  /** @param showErrorAlert `false` for background fetches whose failure the caller tolerates (e.g. a deleted experiment). */
  async getRuns(experimentName: string, params?: { page?: number; pageSize?: number; search?: string }, signal?: AbortSignal, showErrorAlert = true) {
    const rawResponse = await this.get<any>(`${this.API_MLOPS}/experiments/${encodeURIComponent(experimentName)}/runs`, params, undefined, signal, showErrorAlert);
    const mappedItems: Run[] = rawResponse.results.map((apiItem: any) => {
      const camelCaseData = mapKeys(apiItem, (value, key) => camelCase(key));
      const { runId, ...rest } = camelCaseData;
      return {
        id: runId,
        ...rest
      };
    });
    const item = {
      ...rawResponse.pagination,
      items: mappedItems
    };
    return item;
  }

  /**
   * Value of each metric at every training step (epoch) of a run, sorted by step. Keys are returned exactly
   * as MLflow stores them (e.g. `train_metrics.failure.loss`); unknown keys come back as an empty list.
   * Without `keys`, kMLOps returns every metric of the run.
   */
  async getRunMetricHistory(
    experimentName: string,
    runId: string,
    keys: string[],
    signal?: AbortSignal
  ): Promise<Record<string, MetricHistoryPoint[]>> {
    const distinctKeys = Array.from(new Set(keys));
    // No keys = ask for every metric of the run in a single request
    const keyChunks: string[][] = [[]];
    if (distinctKeys.length > 0) {
      keyChunks.length = 0;
      for (let start = 0; start < distinctKeys.length; start += METRIC_HISTORY_MAX_KEYS_PER_REQUEST) {
        keyChunks.push(distinctKeys.slice(start, start + METRIC_HISTORY_MAX_KEYS_PER_REQUEST));
      }
    }
    const partialResults = await Promise.all(
      keyChunks.map(async (chunk) => {
        // Repeated `keys` params are built by hand so they do not depend on how BackendSrv serializes arrays
        const query = chunk.map((key) => `keys=${encodeURIComponent(key)}`).join('&');
        const response = await this.get<{ run_id: string; metrics: Record<string, MetricHistoryPoint[]> }>(
          `${this.API_MLOPS}/experiments/${encodeURIComponent(experimentName)}/runs/${encodeURIComponent(runId)}/metrics/history${query ? `?${query}` : ''}`,
          undefined,
          undefined,
          signal
        );
        return response.metrics ?? {};
      })
    );
    return partialResults.reduce<Record<string, MetricHistoryPoint[]>>((merged, partial) => ({ ...merged, ...partial }), {});
  }

  /**
   * Every run of an experiment, newest first. kMLOps pages them (20 by default, 1-based), so a
   * single call misses the older ones.
   */
  async getAllRuns(experimentName: string, showErrorAlert = true): Promise<Run[]> {
    const pageSize = 100;
    const runs: Run[] = [];
    for (let page = 1; ; page++) {
      const result: any = await this.getRuns(experimentName, { page, pageSize }, undefined, showErrorAlert);
      runs.push(...result.items);
      if (!result.has_next || result.items.length === 0) {
        return runs;
      }
    }
  }

  /** kMLOps deletes experiments by name, from its local state and from MLflow. */
  deleteExperiment(experimentName: string) {
    return this.delete<any>(`${this.API_MLOPS}/experiments/${encodeURIComponent(experimentName)}`);
  }

  /**
   * Stops the training in progress and removes what it created. A 404 means nothing is in progress; the
   * caller handles it, so Grafana does not show its own toast.
   */
  async cancelTraining(experimentName: string): Promise<CancelTrainingResult> {
    const raw = await this.request<any>('POST', `${this.API_MLOPS}/experiments/${encodeURIComponent(experimentName)}/cancel`, undefined, undefined, undefined, undefined, false);
    const deleted = raw.deleted ?? {};
    return {
      message: raw.message ?? '',
      experimentName: raw.experiment_name ?? experimentName,
      trainingId: raw.training_id ?? '',
      status: 'cancelled',
      experimentDeleted: Boolean(raw.experiment_deleted),
      cleanupComplete: Boolean(raw.cleanup_complete),
      deleted: {
        k8sJob: deleted.k8s_job ?? null,
        mlflowRuns: deleted.mlflow_runs ?? [],
        modelVersions: deleted.model_versions ?? [],
        minioObjects: deleted.minio_objects ?? 0,
        localRecord: Boolean(deleted.local_record),
      },
      errors: Array.isArray(raw.errors) ? raw.errors : [],
    };
  }
}



export const mlService = new KmlopsService();
