import { EventNode } from "./EventNode";
import { ThingNode } from "./ThingNode";

export enum ThingDescriptionNodeType {
  THING = "ThingNode",
  EVENT = "EventNode",
}

export const thingDescriptionNodeTypes: Record<ThingDescriptionNodeType, any> = {
  [ThingDescriptionNodeType.THING]: ThingNode,
  [ThingDescriptionNodeType.EVENT]: EventNode,
};
