import * as jsonld from 'jsonld';
import { JsonLdNode } from 'types/jsonLd.types';
import { edgesFromNode, extractProperties, getBestLabel } from 'components/Graph/knowledgeGraph/jsonLdGraphParser';
import { labelFromId } from 'components/Graph/knowledgeGraph/iri';
import { TwinGraph } from './overviewGraph';

/**
 * Reads the JSON-LD export of a twin into what the Overview draws for its members: types, label and
 * literal properties of each node (contextual ones included) and the relations among them. It uses
 * the same helpers as the twins list, so both show nodes the same way.
 *
 * The export expands relative `@id`s against its `@base`, while the twin lists its members by their
 * plain id, so each IRI is matched to a member by its full value or by its local name.
 */
export async function parseTwinGraph(jsonldDoc: unknown, memberIds: string[]): Promise<TwinGraph> {
  const members = new Set(memberIds);
  const memberOf = (iri: string): string | undefined =>
    members.has(iri) ? iri : members.has(labelFromId(iri)) ? labelFromId(iri) : undefined;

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
    graph.nodes[id] = {
      // The export repeats values (one per source of the data), so types are deduplicated
      types: [...new Set(typeIds.map(labelFromId))],
      // Without a label property getBestLabel falls back to the id, which the node shows anyway
      label: label !== labelFromId(node['@id']) ? label : undefined,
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
