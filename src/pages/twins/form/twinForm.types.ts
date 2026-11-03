import { Edge, Node } from 'reactflow';

/** How the twin is being built: free composition or instantiation of an ontology. */
export enum TwinFormMode {
  SCRATCH = 'scratch',
  ONTOLOGY = 'ontology',
}

/** Semantics of a relationship drawn between two nodes of the twin. */
export enum RelationType {
  ASSOCIATIVE = 'associative',
  AGGREGATION = 'aggregation',
  COMPOSITION = 'composition',
}

/** Predicates fixed by the OpenTwins vocabulary for the structural relationship types. */
export const STRUCTURAL_RELATION_PREDICATES: Record<RelationType.AGGREGATION | RelationType.COMPOSITION, string> = {
  [RelationType.AGGREGATION]: 'otv2:hasPart',
  [RelationType.COMPOSITION]: 'otv2:hasChild',
};

/** Kind of element a canvas node represents. Drives rendering, editing rules and JSON-LD output. */
export enum TwinNodeKind {
  /** A Thing already registered in the Things service. Read-only in the form. */
  EXISTING_THING = 'existingThing',
  /** A Thing defined in the form; its Thing Description is created before the twin. */
  NEW_THING = 'newThing',
  /** A non-functional contextual node (no Thing Description) carrying literal properties. */
  CONTEXT = 'context',
  /** A node of the selected ontology, shown as a template. Never exported. */
  ONTOLOGY_TEMPLATE = 'ontologyTemplate',
  /** An instance of an ontology node, exported as `{ "@id", "@type": "<ontologyId>:<name>" }`. */
  ONTOLOGY_INSTANCE = 'ontologyInstance',
}

/** JSON Schema primitive types accepted in WoT data schemas. */
export type DataSchemaType = 'string' | 'number' | 'integer' | 'boolean' | 'object' | 'array';

export const DATA_SCHEMA_TYPES: DataSchemaType[] = ['string', 'number', 'integer', 'boolean', 'object', 'array'];

/**
 * Original JSON of an element imported from a pasted Thing Description. The form only edits a few
 * fields, so everything else (forms, schemas, security...) is written back untouched from here.
 */
type ImportedSource = Record<string, unknown>;

/** Property affordance of a Thing defined in the form. */
export interface ThingPropertyDefinition {
  name: string;
  type: DataSchemaType;
  readOnly: boolean;
  description?: string;
  source?: ImportedSource;
}

/** Action affordance of a Thing defined in the form. Input/output are optional single-type schemas. */
export interface ThingActionDefinition {
  name: string;
  description?: string;
  inputType?: DataSchemaType;
  outputType?: DataSchemaType;
  source?: ImportedSource;
}

/** Event affordance of a Thing defined in the form. */
export interface ThingEventDefinition {
  name: string;
  description?: string;
  dataType?: DataSchemaType;
  source?: ImportedSource;
}

/** WoT link of a Thing defined in the form (e.g. to another Thing of the twin). */
export interface ThingLinkDefinition {
  href: string;
  rel: string;
  source?: ImportedSource;
}

/** Literal value types a contextual node property can hold. */
export type ContextValueType = 'string' | 'number' | 'boolean';

/** Literal property of a contextual node, stored by the Twins service as a graph attribute. */
export interface ContextPropertyDefinition {
  name: string;
  value: string;
  valueType: ContextValueType;
}

/** Minimal WoT link, as used to auto-relate existing Things. */
export interface WoTLink {
  href: string;
  rel?: string;
}

interface BaseTwinNodeData {
  kind: TwinNodeKind;
  /** Identifier written as `@id` in the JSON-LD (independent of the React Flow node id). */
  entityId: string;
  label: string;
  /**
   * Scratch mode: React Flow ids of the other nodes of the twin that type this node. Their `@id`s
   * are written as its `@type`. Kept as node data (not as edges) so a type cannot be set twice.
   */
  typeNodeIds?: string[];
}

export interface ExistingThingNodeData extends BaseTwinNodeData {
  kind: TwinNodeKind.EXISTING_THING;
  description?: string;
  properties: Record<string, { type?: string; [key: string]: unknown }>;
  actions: Record<string, unknown>;
  events: Record<string, unknown>;
  /** Links already stored in its Thing Description. */
  links: WoTLink[];
  /** Links added in the form, posted to the Thing when the twin is created. */
  pendingLinks: WoTLink[];
}

export interface NewThingNodeData extends BaseTwinNodeData {
  kind: TwinNodeKind.NEW_THING;
  description: string;
  properties: ThingPropertyDefinition[];
  actions: ThingActionDefinition[];
  events: ThingEventDefinition[];
  links: ThingLinkDefinition[];
  /** Top-level fields of a pasted Thing Description that the form does not edit (security, base...). */
  importedFields?: ImportedSource;
}

export interface ContextNodeData extends BaseTwinNodeData {
  kind: TwinNodeKind.CONTEXT;
  /** Optional free-form `@type` of the contextual node (e.g. `Room`). */
  contextType: string;
  properties: ContextPropertyDefinition[];
}

export interface OntologyTemplateNodeData extends BaseTwinNodeData {
  kind: TwinNodeKind.ONTOLOGY_TEMPLATE;
  /** Value used as `@type` by its instances: `<ontologyId>:<localName>`. */
  typeId: string;
  types: string[];
  color: string;
  properties: Record<string, unknown>;
}

export interface OntologyInstanceNodeData extends BaseTwinNodeData {
  kind: TwinNodeKind.ONTOLOGY_INSTANCE;
  /** React Flow id (= ontology IRI) of the template this node instantiates. */
  templateNodeId: string;
  templateLabel: string;
  typeId: string;
  color: string;
  /** Properties inherited from the ontology (read-only: the Twins service fills them in). */
  properties: Record<string, unknown>;
}

export type TwinNodeData =
  | ExistingThingNodeData
  | NewThingNodeData
  | ContextNodeData
  | OntologyTemplateNodeData
  | OntologyInstanceNodeData;

export type TwinFlowNode = Node<TwinNodeData>;

/** Node data as drawn on the canvas: the labels of its type nodes are resolved by the canvas. */
export type TwinNodeDisplayData<T extends TwinNodeData = TwinNodeData> = T & { typeLabels?: string[] };

/** Data attached to every relationship edge of the twin form. */
export interface TwinEdgeData {
  /** Key written in the JSON-LD (e.g. `otv2:hasPart`, `connectedTo`, `<ontologyId>:director`). */
  predicate: string;
  relationType: RelationType;
  isBidirectional: boolean;
  /** Disabled edges stay on the canvas but are not exported. */
  disabled: boolean;
  /**
   * Derived from a WoT link of a Thing (a real domain relationship stored in its Thing Description)
   * instead of being a relationship of the twin only. The link is the source of truth.
   */
  isAuto: boolean;
  /** Link edges only: where the link lives, which decides whether it can still be edited. */
  linkOrigin?: LinkOrigin;
}

/** Where the WoT link behind a link edge is stored. */
export enum LinkOrigin {
  /** Already in the Thing Description of a registered Thing. Read-only in the form. */
  SAVED = 'saved',
  /** To be added to a registered Thing when the twin is created (the Thing is shared with other twins). */
  PENDING = 'pending',
  /** Part of a new Thing, registered together with it. */
  NEW_THING = 'newThing',
}

export type TwinFlowEdge = Edge<TwinEdgeData>;

/** A relationship the ontology allows between two of its nodes. */
export interface OntologyRelationOption {
  /** Short predicate name (e.g. `director`). */
  name: string;
  /** JSON-LD key used for instances: `<ontologyId>:<name>`. */
  predicate: string;
}

/** Sections of the "How to build a twin" help panel, so contextual hints can open the right one. */
export enum HelpTopic {
  WHAT_IS_A_TWIN = 'whatIsATwin',
  BUILDING_BLOCKS = 'buildingBlocks',
  RELATIONSHIPS = 'relationships',
  MODES = 'modes',
  STEP_BY_STEP = 'stepByStep',
  ON_CREATE = 'onCreate',
  GLOSSARY = 'glossary',
}
