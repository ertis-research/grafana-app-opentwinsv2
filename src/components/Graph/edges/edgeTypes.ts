import { FloatingEdge } from "./FloatingEdge";

export enum EdgeType {
  FLOATING = "FloatingEdge"
}

export const edgeTypes: Record<EdgeType, any> = {
  [EdgeType.FLOATING]: FloatingEdge,
};
