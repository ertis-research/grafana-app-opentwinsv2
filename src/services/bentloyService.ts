import { ListItem, PaginatedList } from "pages/listsplitview/ListSplitScene"
import { BaseApiClient } from "./baseClient"
import { mapKeys, camelCase } from 'lodash';

export interface DeployedModel extends ListItem{
  serviceName: string
  modelSlug: string
  inferredModelName: string
  baseUrl: string
  predictEndpoint: string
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
}

export interface PaginatedDeployingOps extends Omit<PaginatedList, 'items'>{
    items: DeployingOp[]
}

class BentloyService extends BaseApiClient{
    constructor(){
        super('bentloy-api')
    }

    getModels = async (params?: { page?: number; pageSize?: number; search?: string }, signal?: AbortSignal) => {
        const payload = params ? {
            page: params.page,
            page_size: params.pageSize,
            query: params.search
        } : {}
        const rawResponse = await this.post<any>(`/list_models`, payload);
        const mappedModelItems: DeployedModel[] = rawResponse.discovered_models.map((apiItem: any) => {
            const camelCaseData = mapKeys(apiItem, (value, key) => camelCase(key));
            const { serviceName, ...rest } = camelCaseData;
            console.log(camelCaseData);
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
            console.log(camelCaseData);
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
            "append_date": false
        }
        
        const rawResponse = this.post<any>(`/deploy_model`, payload).then();
        const camelCaseData = mapKeys(rawResponse, (value, key) => camelCase(key));
        console.log(camelCaseData);
        return camelCaseData;
    }

    async deleteModel(modelName: string){
        console.log("hola")
        if(modelName.length===0){
            throw new Error("The name of the model cannot be empty");
        }

        console.log("deleteo")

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

    async postBatchPredict(model: DeployedModel, input: Record<string,any>[]){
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