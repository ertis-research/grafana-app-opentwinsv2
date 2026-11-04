import { EventNode } from "./EventNode";
import { OntologyNode } from "../knowledgeGraph/KnowledgeGraphNode";
import { ThingNode } from "./ThingNode";

export enum NodeType {
  THING = "ThingNode",
  EVENT = "EventNode",
  ONTOLOGY = "OntologyNode"
}

export const nodeTypes: Record<NodeType, any> = {
  [NodeType.THING]: ThingNode,
  [NodeType.EVENT]: EventNode,
  [NodeType.ONTOLOGY]: OntologyNode
};
