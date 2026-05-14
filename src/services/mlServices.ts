import { BaseApiClient } from "./baseClient";

class MLService extends BaseApiClient {
    constructor() {
        super('ml-api');
    }

    checkHealth() {
        return this.get<any>('/healthz');
    }

    listModels() {
        return this.post<any>('/list_models', {});
    }

    predict(payload: { model_name: string; data: { features: number[] } }) {
        return this.post<any>('/predict', payload);
    }

    deployModel(payload: any) {
        return this.post<any>('/deploy_model', payload);
    }

    checkDeployStatus(operationId: string) {
        return this.post<any>('/deploy_status', { operation_id: operationId });
    }

    batchPredict(payload: { requests: any[] }) {
        return this.post<any>('/batch_predict', payload);
    }
}

export const mlService = new MLService();
