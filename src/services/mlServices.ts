import { BaseApiClient } from "./baseClient";
import { ListItem, PaginatedList } from "pages/listsplitview/ListSplitScene";
import { mapKeys, camelCase } from 'lodash';

export interface Run extends ListItem{
  runId: string
  status: string
  source: string
  experimentId: string
  uri?: string
  startTime?: number
  endTime?: number
  metrics: Record<string, number>
  params: Record<string, any>
  tags: Record<string, string>
}

export interface PaginatedModels extends Omit<PaginatedList, 'items'>{
  items: Run[];
}

/** Status of a training as dflow reports it with its logs. */
export type TrainingStatus = 'queued' | 'launching_job' | 'training' | 'completed' | 'failed' | 'cancelled';

export interface Experiment extends ListItem{
  experimentName: string
  source: string
  mlflowId?: string
  internalId?: string
  /** dflow resolves it for every experiment; unknown strings are tolerated in case dflow adds new statuses. */
  status?: TrainingStatus | (string & {})
  /** Why the training failed (or why its cancellation is incomplete), when dflow knows. */
  statusReason?: string | null
  /** Creation time as dflow reports it. */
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

/** What a cancellation removed (dflow `cleanup_cancelled_training`). */
export interface CancelledTrainingCleanup {
  k8sJob: string | null;
  mlflowRuns: string[];
  modelVersions: string[];
  minioObjects: number;
  localRecord: boolean;
}

/** Answer of dflow POST /api/mlops/experiments/{name}/cancel. */
export interface CancelTrainingResult {
  message: string;
  experimentName: string;
  trainingId: string;
  status: 'cancelled';
  /** The model had no other versions, so the whole experiment was deleted. */
  experimentDeleted: boolean;
  /** `false` when a cleanup step failed: the training stays `cancelled` and dflow retries by itself. */
  cleanupComplete: boolean;
  deleted: CancelledTrainingCleanup;
  /** One message per cleanup step that failed. */
  errors: string[];
}

/** Last log lines of the training of an experiment (dflow GET /api/mlops/experiments/{name}/logs). */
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

class DFlowService extends BaseApiClient {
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
   * experiment_name, model_name and dependencies (see dflow POST /api/mlops/experiments).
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
    const item = {
      ...rawResponse.pagination,
      items: mappedItems
    };
    console.log(item);
    return item;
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

  async getRuns(experimentName: string, params?: { page?: number; pageSize?: number; search?: string }, signal?: AbortSignal) {
    const rawResponse = await this.get<any>(`${this.API_MLOPS}/experiments/${experimentName}/runs`, params, undefined, signal);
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
    console.log(item);
    return item;
  }

  /**
   * Every run of an experiment, newest first. dflow pages them (20 by default, from page 0), so a
   * single call misses the older ones.
   */
  async getAllRuns(experimentName: string): Promise<Run[]> {
    const pageSize = 100;
    const runs: Run[] = [];
    for (let page = 0; ; page++) {
      const result: any = await this.getRuns(experimentName, { page, pageSize });
      runs.push(...result.items);
      if (!result.has_next || result.items.length === 0) {
        return runs;
      }
    }
  }

  /** dflow deletes experiments by name, from its local state and from MLflow. */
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



export const mlService = new DFlowService();
