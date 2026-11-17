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

class OpenTrackService extends BaseApiClient {
  constructor() {
    super('opentrack-api');
  }

  API_V1 = '/api/v1/automations';

  listThings() {
    return this.get<any[]>(`${this.API_V1}/things`);
  }

  createAutomation(payload: AutomationCreate) {
    return this.post<any>(`${this.API_V1}/`, payload);
  }

  listAutomations() {
    return this.get<any[]>(`${this.API_V1}/`);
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

export const opentrackService = new OpenTrackService();
