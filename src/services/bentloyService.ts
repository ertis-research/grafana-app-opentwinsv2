import { ListItem, PaginatedList } from "pages/listsplitview/ListSplitScene"
import { BaseApiClient } from "./baseClient"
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
     * Every deployed model and deploy operation. `list_models` pages both lists at once (from page 0,
     * 10 items by default), so a single call misses everything after the first page.
     * With `filters.experimentName`, only those of one model.
     */
    getAllModels = async (filters: DeploymentFilters = {}) => {
        const pageSize = 100;
        const deployed: DeployedModel[] = [];
        const ops: DeployingOp[] = [];
        let first: Awaited<ReturnType<BentloyService['getModels']>> | undefined;
        for (let page = 0; ; page++) {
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

    /** Deploys a version (run) of a model (experiment), naming the deployment `deployName`. */
    async postDeploy(deployName: string, runId: string, experimentName: string){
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
            "experiment_name": experimentName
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

    async deleteModel(modelName: string){
        if(modelName.length===0){
            throw new Error("The name of the model cannot be empty");
        }

        const payload = {
            "service_name": modelName
        }
        await this.post<any>("/delete_model", payload);
    }

    async deleteOperation(operationId: string){
        if(operationId.length===0){
            throw new Error("The name of the model cannot be empty");
        }

        const payload = {
            "operation_id": operationId
        }
        await this.post<any>("/delete_operation", payload);
    }

    async postPredict(model: DeployedModel, input: Record<string,any>){
        const payload = {
            "model_name": model.id,
            "data": input,
            "model_url": model.predictEndpoint
        }
        return await this.post<any>(`/predict`, payload);
    }

    async postBatchPredict(model: DeployedModel, input: Array<Record<string, any>>){
        const payload = {
            "requests": input.map((inputData) => {return {
                "model_name": model.id,
                "data": inputData,
                "model_url": model.predictEndpoint
            }})
        }
        return await this.post<any>(`/batch_predict`, payload);
    }
}



export const bentloyService = new BentloyService();
