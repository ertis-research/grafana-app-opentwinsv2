import { BaseApiClient } from "./baseClient";
import { ExperimentsResponse } from "../pages/MachineLearning/machineLearningTypes";

class MLService extends BaseApiClient {
  constructor() {
    super('ml-api');
  }
  API_CORE = '/api/core';
  API_MLOPS = '/api/mlops';

  // Core ML API methods
  checkHealth() {
    return this.get<any>(`${this.API_CORE}/healthz`);
  }

  listModels() {
    return this.post<any>(`${this.API_CORE}/list_models`, {});
  }

  predict(payload: { model_name: string; data: { features: number[] } }) {
    return this.post<any>(`${this.API_CORE}/predict`, payload);
  }

  deployModel(payload: any) {
    return this.post<any>(`${this.API_CORE}/deploy_model`, payload);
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

  getExperiments() {
    return this.get<ExperimentsResponse>(`${this.API_MLOPS}/experiments`);
  }

  getRuns(experimentName: string) {
    return this.get<any>(`${this.API_MLOPS}/runs/${experimentName}`);
  }

  deleteExperiment(experimentId: string) {
    return this.delete<any>(`${this.API_MLOPS}/experiment/${experimentId}`);
  }
}



export const mlService = new MLService();
