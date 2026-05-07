import { EventNode } from "./EventNode";
import { ThingNode } from "./ThingNode";

export enum NodeType {
  THING = "ThingNode",
  EVENT = "EventNode",
}

export const nodeTypes: Record<NodeType, any> = {
  [NodeType.THING]: ThingNode,
  [NodeType.EVENT]: EventNode,
};
