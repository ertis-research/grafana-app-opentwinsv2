import { ListItem, PaginatedList } from "pages/listsplitview/ListSplitScene"
import { BaseApiClient, describeApiError } from "./baseClient"
import { mapKeys, camelCase } from 'lodash';

export interface DeployedModel extends ListItem{
  serviceName: string
  modelSlug: string
  inferredModelName: string
  baseUrl: string
  predictEndpoint: string
  /** MLflow run (model version) the deployment serves; `null` for deployments made before Bentloy recorded it. */
  runId?: string | null
  /** `runs:/<run_id>/...` URI the deployment was built from. */
  modelUri?: string | null
  /** MLflow experiment (model) the deployment serves. */
  experimentName?: string | null
}

export interface PaginatedDeployedModels extends Omit<PaginatedList, 'items'>{
  items: DeployedModel[]
}

export interface DeployingOp extends ListItem{
    operationId: string
    status: string
    modelName: string
    deployedName: string
    imageRef: string
    updatedAt: string
    /** Why the operation failed, if it did. */
    error?: string | null
    /** MLflow run (model version) being deployed; `null` for operations started without one. */
    runId?: string | null
    modelUri?: string | null
    /** MLflow experiment (model) being deployed. */
    experimentName?: string | null
}

/**
 * Answer of `/delete_model`. Decide on `status` only; `message` is text for the user.
 * `partial_success`: the Deployment and Service are gone but the image could not be deleted from the registry.
 * `error`: nothing was deleted.
 */
export interface DeleteModelResult {
    status: 'success' | 'partial_success' | 'error'
    message: string
}

/** Answer of `/delete_operation`; the deletion continues in the background (`deleting` operation). */
export type DeleteOperationResult =
    | { status: 'pending deletion'; message?: string }
    | { status: 'error'; message: string }

const DEFAULT_LOG_TAIL_LINES = 500;

/**
 * Log of the pod serving a deployment. Expected states (pod starting, scaled to 0) come with
 * `available: false` and a human `reason`, not as an error.
 */
export interface DeploymentLogs {
    serviceName: string
    podName: string | null
    podPhase: string | null
    containerReady: boolean
    restartCount: number
    available: boolean
    reason: string | null
    logs: string
}

/** Step of the image build and rollout that Bentloy reports in `build_logs`. */
export type BuildLogsStep = 'queued' | 'create_job' | 'kaniko_push' | 'apply_resources' | 'rollout' | 'completed' | 'failed'

/** Log of the build job of a deploy operation. `available: false` carries a human `reason` (e.g. job deleted by TTL). */
export interface BuildLogs {
    operationId: string
    jobName: string | null
    podName: string | null
    podPhase: string | null
    step: BuildLogsStep | null
    available: boolean
    reason: string | null
    /** Sections per container: `===== prepare-build-context =====` then `===== kaniko =====`. */
    logs: string
}

interface RawDeploymentLogs {
    service_name: string
    pod_name: string | null
    pod_phase: string | null
    container_ready: boolean
    restart_count: number
    available: boolean
    reason: string | null
    logs: string
}

interface RawBuildLogs {
    operation_id: string
    job_name: string | null
    pod_name: string | null
    pod_phase: string | null
    step: BuildLogsStep | null
    available: boolean
    reason: string | null
    logs: string
}

/** Filters of `list_models`, applied by Bentloy before paging. */
export interface DeploymentFilters {
    /** Part of the deployed name, case-insensitive. */
    search?: string
    /** Exact name of the MLflow experiment (model) the deployments serve. */
    experimentName?: string
    /** Exact MLflow run (version) the deployments serve. */
    runId?: string
}

export interface PaginatedDeployingOps extends Omit<PaginatedList, 'items'>{
    items: DeployingOp[]
}

/** Prefix Bentloy adds to a deployment name to build the Kubernetes service name (`DeployedModel.id`). */
export const BENTLOY_SERVICE_PREFIX = 'bentloy-model-';

/**
 * Why a deployment name cannot be used, or `undefined` when it may be accepted. The maximum length is
 * not checked here: it depends on the gateway's configured prefix, so only the server knows it.
 */
export function validateDeployName(name: string): string | undefined {
    const trimmed = name.trim();
    if (trimmed.length === 0 || !/[a-z0-9]/i.test(trimmed)) {
        return 'Use a name with at least one letter or digit.';
    }
    return undefined;
}

/** A failed `deploy_model`, classified from the HTTP status and the structured fields of the body. */
export type DeployError =
    | { kind: 'nameInUse'; resourceName: string; runId?: string; experimentName?: string; detail: string }
    | { kind: 'inProgress'; resourceName: string; operationId: string; status: string; detail: string }
    | { kind: 'invalidName'; maxLength?: number; detail: string }
    | { kind: 'unavailable'; detail: string }
    | { kind: 'other'; message: string };

/**
 * Classifies a `postDeploy` failure. Only the status and the `conflict` / `invalid_field` fields
 * are used, never the wording of `detail`, which Bentloy may change.
 */
export function parseDeployError(err: unknown): DeployError {
    const { status, data } = (err ?? {}) as { status?: number; data?: Record<string, unknown> | string };
    const body: Record<string, unknown> = data && typeof data === 'object' ? data : {};
    const text = (value: unknown): string | undefined => (typeof value === 'string' && value !== '' ? value : undefined);
    const detail = text(body.detail) ?? text(body.error) ?? '';

    if (status === 409 && body.conflict === 'exists') {
        return {
            kind: 'nameInUse',
            resourceName: text(body.resource_name) ?? '',
            runId: text(body.run_id),
            experimentName: text(body.experiment_name),
            detail,
        };
    }
    if (status === 409 && body.conflict === 'in_progress') {
        return {
            kind: 'inProgress',
            resourceName: text(body.resource_name) ?? '',
            operationId: text(body.operation_id) ?? '',
            status: text(body.status) ?? '',
            detail,
        };
    }
    if (status === 400 && body.invalid_field === 'deployed_name') {
        return { kind: 'invalidName', maxLength: typeof body.max_length === 'number' ? body.max_length : undefined, detail };
    }
    if (status === 503) {
        return { kind: 'unavailable', detail };
    }
    return { kind: 'other', message: describeApiError(err, 'Could not deploy the model.') };
}

class BentloyService extends BaseApiClient{
    constructor(){
        super('bentloy-api')
    }

    getModels = async (params?: { page?: number; pageSize?: number } & DeploymentFilters, signal?: AbortSignal) => {
        const payload = params ? {
            page: params.page,
            page_size: params.pageSize,
            query: params.search,
            experiment_name: params.experimentName,
            run_id: params.runId,
        } : {}
        // Read-only despite being a POST: safe to retry when Grafana reuses a keep-alive connection
        // the gateway already closed (intermittent 502)
        const rawResponse = await this.request<any>('POST', `/list_models`, payload, undefined, undefined, signal, true, true);
        const mappedModelItems: DeployedModel[] = rawResponse.discovered_models.map((apiItem: any) => {
            const camelCaseData = mapKeys(apiItem, (value, key) => camelCase(key));
            const { serviceName, ...rest } = camelCaseData;
            return {
                id: serviceName,
                ...rest
            };
        });
        const modelItem: PaginatedDeployedModels = {
            ...rawResponse.pagination.discovered_models,
            items: mappedModelItems
        };
        const mappedOpsItems: DeployingOp[] = rawResponse.deploy_operations.map((apiItem: any) => {
            const camelCaseData = mapKeys(apiItem, (value, key) => camelCase(key));
            const { operationId, ...rest } = camelCaseData;
            return {
                id: operationId,
                ...rest
            };
        });
        const opsItem: PaginatedDeployingOps = {
            ...rawResponse.pagination.deploy_operations,
            items: mappedOpsItems
        };
        return ({deployed: modelItem, ops: opsItem});
    }

    /**
     * Every deployed model and deploy operation. `list_models` pages both lists at once (1-based,
     * 10 items by default), so a single call misses everything after the first page.
     * With `filters.experimentName`, only those of one model.
     */
    getAllModels = async (filters: DeploymentFilters = {}) => {
        const pageSize = 100;
        const deployed: DeployedModel[] = [];
        const ops: DeployingOp[] = [];
        let first: Awaited<ReturnType<BentloyService['getModels']>> | undefined;
        for (let page = 1; ; page++) {
            const result = await this.getModels({ page, pageSize, ...filters });
            first ??= result;
            deployed.push(...result.deployed.items);
            ops.push(...result.ops.items);
            // Bentloy returns the pagination of each list in snake_case
            const deployedPagination = result.deployed as unknown as { has_next?: boolean };
            const opsPagination = result.ops as unknown as { has_next?: boolean };
            const isLastPage = !deployedPagination.has_next && !opsPagination.has_next;
            // Also stop on a page with nothing new, in case the pagination info is missing
            if (isLastPage || (result.deployed.items.length === 0 && result.ops.items.length === 0)) {
                break;
            }
        }
        return {
            deployed: { ...first!.deployed, items: deployed },
            ops: { ...first!.ops, items: ops },
        };
    }

    /**
     * Deploys a version (run) of a model (experiment), naming the deployment `deployName`.
     * Failures keep the BackendSrv `status` and `data`, so `parseDeployError` can classify them.
     * With `overwrite`, Bentloy replaces an existing deployment of that name instead of answering 409.
     */
    async postDeploy(deployName: string, runId: string, experimentName: string, options: { overwrite?: boolean } = {}){
        if(deployName.length===0){
            throw new Error("The name of the deployment cannot be empty");
        }
        if(runId.length===0){
            throw new Error("The runId cannot be empty");
        }

        const payload = {
            "model_name": deployName,
            "replicas": 1,
            "run_id": runId,
            "model_uri": `runs:/${runId}/ludwig-model`,
            "insecure_registry_tls": false,
            "deployed_name": deployName,
            "append_date": false,
            // Lets Bentloy tell which model the deployment belongs to, to list them per model
            "experiment_name": experimentName,
            "overwrite": options.overwrite ?? false
        }

        // Bentloy answers invalid requests with 400/403/500 and their reason in `detail`, which the
        // caller shows: no Grafana alert as well
        const rawResponse = await this.request<any>('POST', `/deploy_model`, payload, undefined, undefined, undefined, false);
        // Gateways older than that answer them with a 200 and an "error" field
        if (rawResponse?.error) {
            throw new Error(rawResponse.error);
        }
        return mapKeys(rawResponse, (value, key) => camelCase(key));
    }

    /**
     * Full log of a failed operation (failed / delete_failed). `list_models` only reports the short reason
     * in `error`, so the log is fetched when the user asks for it. `null` when Bentloy has none.
     */
    async getOperationLog(operationId: string): Promise<string | null> {
        const status = await this.request<{ error_log?: string | null; error?: string | null }>(
            'POST', '/deploy_status', { operation_id: operationId }, undefined, undefined, undefined, false,
            true // read-only status lookup: safe to repeat
        );
        // Gateways without `error_log` put the whole log in `error`
        return status?.error_log ?? status?.error ?? null;
    }

    /**
     * Deletes a deployment. `serviceName` must be the `bentloy-model-*` name from `list_models`
     * (`DeployedModel.id`), never the deployed or inferred name. HTTP failures throw; a refusal by
     * Bentloy comes back as `status: 'error'`.
     */
    async deleteModel(serviceName: string): Promise<DeleteModelResult> {
        if(serviceName.length===0){
            throw new Error("The name of the model cannot be empty");
        }

        const payload = {
            "service_name": serviceName
        }
        return await this.post<DeleteModelResult>("/delete_model", payload);
    }

    /**
     * Asks Bentloy to remove an operation from its history. The removal is asynchronous: success only
     * means `pending deletion`, and the operation shows as `deleting` until it disappears.
     */
    async deleteOperation(operationId: string): Promise<DeleteOperationResult> {
        if(operationId.length===0){
            throw new Error("The id of the operation cannot be empty");
        }

        const payload = {
            "operation_id": operationId
        }
        return await this.post<DeleteOperationResult>("/delete_operation", payload);
    }

    /**
     * Last lines of the log of the pod serving a deployment. Meant to be polled: it neither alerts nor retries
     * transient errors, since the next poll is the retry. A 404 means the deployment does not exist.
     * @param serviceName `bentloy-model-*` name (`DeployedModel.id`).
     */
    async getDeploymentLogs(
        serviceName: string,
        options: { tailLines?: number; previous?: boolean } = {},
        signal?: AbortSignal
    ): Promise<DeploymentLogs> {
        const raw = await this.request<RawDeploymentLogs>(
            'POST', '/deployment_logs',
            { service_name: serviceName, tail_lines: options.tailLines ?? DEFAULT_LOG_TAIL_LINES, previous: options.previous ?? false },
            undefined, undefined, signal, false
        );
        return {
            serviceName: raw.service_name,
            podName: raw.pod_name,
            podPhase: raw.pod_phase,
            containerReady: raw.container_ready,
            restartCount: raw.restart_count,
            available: raw.available,
            reason: raw.reason,
            logs: raw.logs ?? '',
        };
    }

    /**
     * Last lines of the image build and rollout of a deploy operation, one `===== container =====` section per
     * container. Operations live in gateway memory, so a 404 also happens after a gateway restart.
     * Like `getDeploymentLogs`, it is polled and so is neither alerted nor retried.
     */
    async getBuildLogs(operationId: string, options: { tailLines?: number } = {}, signal?: AbortSignal): Promise<BuildLogs> {
        const raw = await this.request<RawBuildLogs>(
            'POST', '/build_logs',
            { operation_id: operationId, tail_lines: options.tailLines ?? DEFAULT_LOG_TAIL_LINES },
            undefined, undefined, signal, false
        );
        return {
            operationId: raw.operation_id,
            jobName: raw.job_name,
            podName: raw.pod_name,
            podPhase: raw.pod_phase,
            step: raw.step,
            available: raw.available,
            reason: raw.reason,
            logs: raw.logs ?? '',
        };
    }

    async postPredict(model: DeployedModel, input: Record<string,any>){
        const payload = {
            "model_name": bentloyModelName(model),
            "data": input,
            "model_url": model.predictEndpoint
        }
        return await this.post<any>(`/predict`, payload);
    }

    async postBatchPredict(model: DeployedModel, input: Array<Record<string, any>>){
        const payload = {
            "requests": input.map((inputData) => {return {
                "model_name": bentloyModelName(model),
                "data": inputData,
                "model_url": model.predictEndpoint
            }})
        }
        return await this.post<any>(`/batch_predict`, payload);
    }
}



/**
 * Name Bentloy resolves as `bentloy-model-{slug}`. `id` is the k8s service name, which would double the prefix;
 * the fallbacks cover deployments whose inferred name is missing.
 */
export function bentloyModelName(model: DeployedModel): string {
    return model.inferredModelName || model.modelSlug || model.id
}

/**
 * Name to show for a deployment. Same as `bentloyModelName`, except that when it falls back to the service name
 * the Bentloy prefix is dropped, since it carries no information for the user. Never use it to call Bentloy.
 */
export function bentloyDeploymentLabel(model: DeployedModel): string {
    const name = bentloyModelName(model)
    return name.startsWith(BENTLOY_SERVICE_PREFIX) ? name.slice(BENTLOY_SERVICE_PREFIX.length) || name : name
}

export const bentloyService = new BentloyService();
