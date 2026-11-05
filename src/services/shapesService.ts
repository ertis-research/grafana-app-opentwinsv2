import { BaseApiClient } from "./baseClient";

/** Summary of a SHACL Shape Graph as returned by the shapes listing. */
export interface ShapeGraphSummary {
  shapeId: string;
  countShapes: number;
}

export interface PaginatedShapeGraphs {
  items: ShapeGraphSummary[];
  totalCount: number;
}

const SERVICE_ID = '/twins';

class ShapesService extends BaseApiClient {
  getShapeGraphs(params?: { page?: number; pageSize?: number; search?: string }, signal?: AbortSignal) {
    return this.get<PaginatedShapeGraphs>(`${SERVICE_ID}/shapes`, params, undefined, signal);
  }
}

export const shapesService = new ShapesService();
