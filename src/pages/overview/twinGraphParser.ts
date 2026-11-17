import * as jsonld from 'jsonld';
import { JsonLdNode } from 'types/jsonLd.types';
import { edgesFromNode, extractProperties, getBestLabel } from 'components/Graph/knowledgeGraph/jsonLdGraphParser';
import { labelFromId } from 'components/Graph/knowledgeGraph/iri';
import { TwinMember } from 'services/twinsService';
import { TwinGraph } from './overviewGraph';

/**
 * Reads the JSON-LD export of a twin into what the Overview draws for its members: types, label and
 * literal properties of each node (contextual ones included) and the relations among them. It uses
 * the same helpers as the twins list, so both show nodes the same way.
 *
 * The export expands relative `@id`s against its `@base`, while the twin lists its members by their
 * plain id, so each IRI is matched to a member by its full value or by its local name. The Twins
 * service also exports a Thing that has a title under that title instead of its id, so the name of
 * each member is tried last (only when no other member has the same name).
 */
export async function parseTwinGraph(jsonldDoc: unknown, members: TwinMember[]): Promise<TwinGraph> {
  const memberIds = new Set(members.map((m) => m.thingId));
  const nameCounts = new Map<string, number>();
  members.forEach(({ name }) => name && nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1));
  const idByName = new Map(members.filter(({ name }) => name && nameCounts.get(name) === 1).map((m) => [m.name!, m.thingId]));
  const memberOf = (iri: string): string | undefined => {
    const localName = labelFromId(iri);
    if (memberIds.has(iri)) {
      return iri;
    }
    return memberIds.has(localName) ? localName : idByName.get(localName);
  };

  const expanded = (await jsonld.expand(jsonldDoc as any)) as unknown as JsonLdNode[];
  const graph: TwinGraph = { nodes: {}, relations: [] };
  const relationKeys = new Set<string>();

  for (const node of expanded) {
    const id = node['@id'] ? memberOf(node['@id']) : undefined;
    if (!id) {
      continue;
    }
    const typeIds = ([] as string[]).concat((node['@type'] as string | string[] | undefined) ?? []);
    const label = getBestLabel(node);
    const exportedId = labelFromId(node['@id']);
    graph.nodes[id] = {
      // The export repeats values (one per source of the data), so types are deduplicated
      types: [...new Set(typeIds.map(labelFromId))],
      // Without a label property getBestLabel falls back to the id, which the node shows anyway
      label: label !== exportedId && label !== id ? label : undefined,
      properties: extractProperties(node),
    };
    for (const { predicate, target } of edgesFromNode(node)) {
      const targetId = memberOf(target);
      const key = JSON.stringify([id, predicate, targetId]);
      if (targetId && targetId !== id && !relationKeys.has(key)) {
        relationKeys.add(key);
        graph.relations.push({ source: id, target: targetId, label: labelFromId(predicate) });
      }
    }
  }
  return graph;
}
