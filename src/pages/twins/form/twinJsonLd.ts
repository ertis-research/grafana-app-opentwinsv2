import { labelFromId } from 'components/Graph/knowledgeGraph/iri';
import { JsonLdGraph, JsonLdNode } from 'types/jsonLd.types';
import { TD_CONTEXT, withTypeFirst } from 'pages/things/form/thingPayload';
import { WoTThing } from 'types/wot.types';
import {
  ContextPropertyDefinition,
  DATA_SCHEMA_TYPES,
  DataSchemaType,
  NewThingNodeData,
  TwinFlowEdge,
  TwinFlowNode,
  TwinFormMode,
  TwinNodeKind,
} from './twinForm.types';

/**
 * Builds the `@type` an instance of an ontology node must carry. The Twins service registers
 * every ontology node as `<ontologyId>:<localName>`.
 */
export function toOntologyTypeId(ontologyId: string, nodeIri: string): string {
  return `${ontologyId}:${labelFromId(nodeIri)}`;
}

/** Builds the JSON-LD key of an ontology relationship, as read by the instantiation validator. */
export function toOntologyPredicate(ontologyId: string, predicateName: string): string {
  return `${ontologyId}:${labelFromId(predicateName)}`;
}

function parseContextValue({ value, valueType }: ContextPropertyDefinition): string | number | boolean {
  if (valueType === 'number') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : value;
  }
  if (valueType === 'boolean') {
    return value.trim().toLowerCase() === 'true';
  }
  return value;
}

/** Adds a type to `@type`, keeping a single string when there is only one (the usual JSON-LD shape). */
function addType(entry: JsonLdNode, type: string) {
  const current = entry['@type'];
  const types = current === undefined ? [] : Array.isArray(current) ? current : [current];
  if (!types.includes(type)) {
    entry['@type'] = types.length === 0 ? type : [...types, type];
  }
}

/**
 * Writes every enabled edge as a relationship of its source entry. Bidirectional edges are mirrored
 * on the target entry, skipping duplicates when the user also drew the reverse edge by hand.
 */
function appendRelations(entries: Map<string, JsonLdNode>, edges: TwinFlowEdge[]) {
  const addReference = (from: JsonLdNode, predicate: string, targetId: string) => {
    const references = (from[predicate] as Array<{ '@id': string }> | undefined) ?? [];
    if (!references.some((ref) => ref['@id'] === targetId)) {
      from[predicate] = [...references, { '@id': targetId }];
    }
  };

  for (const edge of edges) {
    const source = entries.get(edge.source);
    const target = entries.get(edge.target);
    const predicate = edge.data?.predicate?.trim();
    if (!source || !target || !predicate || edge.data?.disabled) {
      continue;
    }
    addReference(source, predicate, target['@id']);
    if (edge.data?.isBidirectional) {
      addReference(target, predicate, source['@id']);
    }
  }
}

/**
 * JSON-LD sent to `POST /twins/{twinId}`: existing Things and new Things are referenced by id
 * (their Thing Descriptions live in the Things service) and contextual nodes carry their literals.
 */
export function buildScratchTwinGraph(nodes: TwinFlowNode[], edges: TwinFlowEdge[]): JsonLdGraph {
  const entries = new Map<string, JsonLdNode>();

  for (const node of nodes) {
    const data = node.data;
    const entityId = data.entityId.trim();
    if (!entityId) {
      continue;
    }
    if (data.kind === TwinNodeKind.EXISTING_THING || data.kind === TwinNodeKind.NEW_THING) {
      entries.set(node.id, { '@id': entityId });
    } else if (data.kind === TwinNodeKind.CONTEXT) {
      const entry: JsonLdNode = { '@id': entityId };
      // Stored by the Twins service as a literal attribute of the contextual node
      if (data.label.trim() && data.label.trim() !== entityId) {
        entry.title = data.label.trim();
      }
      if (data.contextType.trim()) {
        entry['@type'] = data.contextType.trim();
      }
      for (const property of data.properties) {
        if (property.name.trim()) {
          entry[property.name.trim()] = parseContextValue(property);
        }
      }
      entries.set(node.id, entry);
    }
  }

  // Types are written by id: the Twins service links the node to the twin node with that `@id`
  for (const node of nodes) {
    const entry = entries.get(node.id);
    for (const typeNodeId of node.data.typeNodeIds ?? []) {
      const typeEntry = entries.get(typeNodeId);
      if (entry && typeEntry) {
        addType(entry, typeEntry['@id']);
      }
    }
  }

  appendRelations(entries, edges);
  return { '@graph': Array.from(entries.values()) };
}

/**
 * JSON-LD sent to `PUT /ontologies/{ontologyId}/instanciate/{twinId}`. Only instances are exported:
 * the ontology nodes shown on the canvas are templates and already exist in the ontology.
 */
export function buildOntologyInstanceGraph(nodes: TwinFlowNode[], edges: TwinFlowEdge[]): JsonLdGraph {
  const entries = new Map<string, JsonLdNode>();

  for (const node of nodes) {
    const data = node.data;
    const entityId = data.entityId.trim();
    if (data.kind !== TwinNodeKind.ONTOLOGY_INSTANCE || !entityId) {
      continue;
    }
    const entry: JsonLdNode = { '@id': entityId, '@type': data.typeId };
    // The Twins service uses `title` as the Thing title and falls back to the id otherwise
    if (data.label.trim() && data.label.trim() !== entityId) {
      entry.title = data.label.trim();
    }
    entries.set(node.id, entry);
  }

  appendRelations(entries, edges);
  return { '@graph': Array.from(entries.values()) };
}

/** Builds the JSON-LD for the current mode (used by both the preview and the save). */
export function buildTwinGraph(mode: TwinFormMode, nodes: TwinFlowNode[], edges: TwinFlowEdge[]): JsonLdGraph {
  return mode === TwinFormMode.ONTOLOGY ? buildOntologyInstanceGraph(nodes, edges) : buildScratchTwinGraph(nodes, edges);
}

type JsonObject = Record<string, unknown>;

/** Fields of an affordance that do not describe its data schema, so they survive a type change. */
const AFFORDANCE_KEYS = ['@type', 'title', 'titles', 'descriptions', 'forms', 'uriVariables', 'observable', 'writeOnly'];

/** Thing Description fields edited by the form; the rest are kept as `importedFields`. */
const EDITED_TD_KEYS = ['id', 'title', 'description', 'properties', 'actions', 'events', 'links'];

const isJsonObject = (value: unknown): value is JsonObject => typeof value === 'object' && value !== null && !Array.isArray(value);

const asText = (value: unknown): string => (typeof value === 'string' ? value : '');

const toSchemaType = (value: unknown): DataSchemaType | undefined =>
  DATA_SCHEMA_TYPES.includes(value as DataSchemaType) ? (value as DataSchemaType) : undefined;

const schemaTypeOf = (schema: unknown): DataSchemaType | undefined => (isJsonObject(schema) ? toSchemaType(schema.type) : undefined);

const pick = (source: JsonObject, keys: string[]): JsonObject =>
  Object.fromEntries(Object.entries(source).filter(([key]) => keys.includes(key)));

const omit = (source: JsonObject, keys: string[]): JsonObject =>
  Object.fromEntries(Object.entries(source).filter(([key]) => !keys.includes(key)));

const withDescription = (target: JsonObject, description?: string): JsonObject => {
  const rest = omit(target, ['description']);
  return description?.trim() ? { ...rest, description: description.trim() } : rest;
};

/**
 * Keeps the imported schema while its type is unchanged (it may hold `properties`, `enum`, units...),
 * and replaces it with a plain `{ type }` schema once the user picks another type.
 */
const resolveSchema = (sourceSchema: unknown, type?: DataSchemaType): unknown =>
  !type ? undefined : withTypeFirst(schemaTypeOf(sourceSchema) === type ? sourceSchema : { type });

/**
 * Converts a Thing defined in the form into a WoT Thing Description for `POST /things`. It must match
 * what the Things form writes (TD 1.1, no empty affordance maps, "type" first in every schema), so a
 * Thing is the same wherever it is created.
 */
export function buildThingDescription(data: NewThingNodeData): WoTThing {
  const properties: JsonObject = {};
  for (const property of data.properties) {
    const source = property.source;
    const base = source?.type === property.type ? source : pick(source ?? {}, AFFORDANCE_KEYS);
    // An imported `readOnly: false` is kept as written; a checked box always wins over the source
    const readOnly = property.readOnly ? { readOnly: true } : source?.readOnly === false ? { readOnly: false } : {};
    // Properties created here are observable, as in the Things form; imported ones keep what they had
    const observable = source ? {} : { observable: true };
    properties[property.name.trim()] = withTypeFirst(
      withDescription({ ...omit(base, ['readOnly']), ...observable, type: property.type, ...readOnly }, property.description)
    );
  }

  const actions: JsonObject = {};
  for (const action of data.actions) {
    const input = resolveSchema(action.source?.input, action.inputType);
    const output = resolveSchema(action.source?.output, action.outputType);
    actions[action.name.trim()] = withDescription(
      { ...omit(action.source ?? {}, ['input', 'output']), ...(input ? { input } : {}), ...(output ? { output } : {}) },
      action.description
    );
  }

  const events: JsonObject = {};
  for (const event of data.events) {
    const eventData = resolveSchema(event.source?.data, event.dataType);
    events[event.name.trim()] = withDescription(
      { ...omit(event.source ?? {}, ['data']), ...(eventData ? { data: eventData } : {}) },
      event.description
    );
  }

  const links = data.links
    .filter((link) => link.href.trim())
    .map((link) => ({
      ...omit(link.source ?? {}, ['rel']),
      href: link.href.trim(),
      ...(link.rel.trim() ? { rel: link.rel.trim() } : {}),
    }));

  const nonEmpty = (name: string, affordances: JsonObject): JsonObject => (Object.keys(affordances).length > 0 ? { [name]: affordances } : {});

  return {
    '@context': [TD_CONTEXT],
    // An imported "@context" (even TD 1.0) is the author's choice and is kept
    ...data.importedFields,
    id: data.entityId.trim(),
    title: data.label.trim() || data.entityId.trim(),
    ...(data.description.trim() ? { description: data.description.trim() } : {}),
    ...nonEmpty('properties', properties),
    ...nonEmpty('actions', actions),
    ...nonEmpty('events', events),
    ...(links.length > 0 ? { links } : {}),
  };
}

/**
 * Converts a pasted Thing Description into an editable new Thing, keeping every field the form does
 * not edit so it is written back unchanged. Throws an `Error` with a user-facing message when the
 * text is not a usable Thing Description.
 */
export function thingDescriptionToDraft(text: string): NewThingNodeData {
  let td: unknown;
  try {
    td = JSON.parse(text);
  } catch (error) {
    throw new Error(`The text is not valid JSON: ${(error as Error).message}`);
  }
  if (!isJsonObject(td)) {
    throw new Error('A Thing Description must be a JSON object.');
  }
  for (const key of ['properties', 'actions', 'events']) {
    if (td[key] !== undefined && !isJsonObject(td[key])) {
      throw new Error(`"${key}" must be an object keyed by the name of each affordance.`);
    }
  }
  if (td.links !== undefined && !Array.isArray(td.links)) {
    throw new Error('"links" must be an array.');
  }

  const affordances = (key: string): Array<[string, JsonObject]> =>
    Object.entries((td as JsonObject)[key] ?? {}).map(([name, value]) => [name, isJsonObject(value) ? value : {}]);

  return {
    kind: TwinNodeKind.NEW_THING,
    entityId: asText(td.id).trim(),
    label: asText(td.title),
    description: asText(td.description),
    properties: affordances('properties').map(([name, source]) => ({
      name,
      type: toSchemaType(source.type) ?? 'string',
      readOnly: source.readOnly === true,
      description: asText(source.description),
      source,
    })),
    actions: affordances('actions').map(([name, source]) => ({
      name,
      description: asText(source.description),
      inputType: schemaTypeOf(source.input),
      outputType: schemaTypeOf(source.output),
      source,
    })),
    events: affordances('events').map(([name, source]) => ({
      name,
      description: asText(source.description),
      dataType: schemaTypeOf(source.data),
      source,
    })),
    links: ((td.links as unknown[] | undefined) ?? [])
      .filter(isJsonObject)
      .map((source) => ({ href: asText(source.href), rel: asText(source.rel), source })),
    importedFields: omit(td, EDITED_TD_KEYS),
  };
}

/** Prefix required for the IDs of twins and Things (they are URNs in OpenTwins). */
export const REQUIRED_ID_PREFIX = 'urn:';

/** True when nothing has been typed after the fixed `urn:` prefix, so `urn:` alone counts as empty. */
export const isIdEmpty = (id: string): boolean => !id.trim().replace(/^urn:/i, '').trim();

/** True when the ID is empty (reported separately) or a URN. */
export const hasValidIdPrefix = (id: string): boolean => !id.trim() || id.trim().startsWith(REQUIRED_ID_PREFIX);

function findDuplicates(names: string[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const name of names) {
    if (seen.has(name)) {
      duplicates.add(name);
    }
    seen.add(name);
  }
  return [...duplicates];
}

/**
 * Lists the reasons the current draft cannot be saved yet (empty when it is ready).
 * Kept pure so the toolbar can disable the save action and explain why.
 */
export function findTwinDraftProblems(params: {
  mode: TwinFormMode;
  twinId: string;
  ontologyId?: string;
  nodes: TwinFlowNode[];
}): string[] {
  const { mode, twinId, ontologyId, nodes } = params;
  const problems: string[] = [];
  const exportable = nodes.filter((n) => n.data.kind !== TwinNodeKind.ONTOLOGY_TEMPLATE);

  if (isIdEmpty(twinId)) {
    problems.push('Enter a Twin ID.');
  } else if (!hasValidIdPrefix(twinId)) {
    problems.push(`The Twin ID must start with "${REQUIRED_ID_PREFIX}".`);
  }
  if (mode === TwinFormMode.ONTOLOGY && !ontologyId) {
    problems.push('Select an ontology.');
  }
  if (exportable.length === 0) {
    problems.push(mode === TwinFormMode.ONTOLOGY ? 'Create at least one ontology instance.' : 'Add at least one node.');
  }
  if (exportable.some((n) => !n.data.entityId.trim())) {
    problems.push('Every node needs an ID.');
  }
  // New Things and ontology instances are registered as Things, whose IDs are URNs
  const invalidThingIds = exportable
    .filter((n) => n.data.kind === TwinNodeKind.NEW_THING || n.data.kind === TwinNodeKind.ONTOLOGY_INSTANCE)
    .map((n) => n.data.entityId.trim())
    .filter((id) => !hasValidIdPrefix(id));
  if (invalidThingIds.length > 0) {
    problems.push(`Thing IDs must start with "${REQUIRED_ID_PREFIX}": ${invalidThingIds.join(', ')}.`);
  }

  const duplicateIds = findDuplicates(exportable.map((n) => n.data.entityId.trim()).filter(Boolean));
  if (duplicateIds.length > 0) {
    problems.push(`Node IDs must be unique: ${duplicateIds.join(', ')}.`);
  }
  if (twinId.trim() && exportable.some((n) => n.data.entityId.trim() === twinId.trim())) {
    problems.push('The Twin ID cannot be reused as a node ID.');
  }

  for (const node of exportable) {
    const data = node.data;
    const name = data.entityId || 'a node';
    if (data.kind === TwinNodeKind.NEW_THING) {
      const affordanceNames = [
        ...data.properties.map((p) => p.name.trim()),
        ...data.actions.map((a) => a.name.trim()),
        ...data.events.map((e) => e.name.trim()),
      ];
      if (affordanceNames.some((affordance) => !affordance)) {
        problems.push(`Every property, action and event of ${name} needs a name.`);
      }
      const duplicated = findDuplicates(affordanceNames.filter(Boolean));
      if (duplicated.length > 0) {
        problems.push(`Duplicated affordance names in ${name}: ${duplicated.join(', ')}.`);
      }
      if (data.links.some((link) => !link.href.trim())) {
        problems.push(`Every link of ${name} needs a target (href).`);
      }
    }
    if (data.kind === TwinNodeKind.CONTEXT) {
      const propertyNames = data.properties.map((p) => p.name.trim());
      if (propertyNames.some((propertyName) => !propertyName)) {
        problems.push(`Every property of ${name} needs a name.`);
      }
      // Names such as "@id" would overwrite JSON-LD keywords of the node
      if (propertyNames.some((propertyName) => propertyName.startsWith('@'))) {
        problems.push(`Property names of ${name} cannot start with "@".`);
      }
      const duplicated = findDuplicates(propertyNames.filter(Boolean));
      if (duplicated.length > 0) {
        problems.push(`Duplicated property names in ${name}: ${duplicated.join(', ')}.`);
      }
    }
  }

  return problems;
}
