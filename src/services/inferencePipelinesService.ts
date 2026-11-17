import { BaseApiClient } from "./baseClient";

export interface PropertyMapping {
  property: string;
  mapping_key: string;
}

export interface TargetEvent {
  topic: string;
  event_type: string;
}

export interface AutomationCreate {
  name: string;
  cron_expression: string;
  source_things: Record<string, PropertyMapping[]>;
  ml_model: string;
  target_events: TargetEvent[];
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
    return this.post<any>(`${this.API_V1}/`, payload);
  }

  /** @param showErrorAlert `false` when the caller shows the failure itself. */
  listAutomations(showErrorAlert?: boolean) {
    return this.get<any[]>(`${this.API_V1}/`, undefined, undefined, undefined, showErrorAlert);
  }

  deleteAutomation(id: number) {
    return this.delete(`${this.API_V1}/${id}`);
  }

  updateStatus(id: number, status: 'active' | 'paused') {
    return this.request<any>('PATCH', `${this.API_V1}/${id}/status`, { status });
  }

  triggerAutomation(id: number) {
    return this.post(`${this.API_V1}/${id}/trigger`);
  }

  getExecutions(id: number) {
    return this.get<any[]>(`${this.API_V1}/${id}/executions`);
  }
}

export const inferencePipelinesService = new InferencePipelinesService();
