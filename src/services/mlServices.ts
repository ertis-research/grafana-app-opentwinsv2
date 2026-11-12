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

export interface Experiment extends ListItem{
  experimentName: string
  source: string
  mlflowId?: string
  internalId?: string
  status?: string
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

  predict(payload: { model_name: string; data: { features: number[] } }) {
    return this.post<any>(`${this.API_CORE}/predict`, payload);
  }

  checkDeployStatus(operationId: string) {
    return this.post<any>(`${this.API_CORE}/deploy_status`, { operation_id: operationId });
  }

  batchPredict(payload: { requests: any[] }) {
    return this.post<any>(`${this.API_CORE}/batch_predict`, payload);
  }

  // MLOps related methods

  createExperiment(formData: FormData) {
    return this.requestWithNativeFetch<any>('POST', `${this.API_MLOPS}/experiment`, formData);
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

  async getExperiment(experimentName: string){
    const rawResponse = await this.get<any>(`${this.API_MLOPS}/experiments/${experimentName}`);
    const camelCaseData = mapKeys(rawResponse, (value, key) => camelCase(key));
    return camelCaseData as unknown as Experiment;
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

  deleteExperiment(experimentId: string) {
    return this.delete<any>(`${this.API_MLOPS}/experiment/${experimentId}`);
  }
}



export const mlService = new DFlowService();
