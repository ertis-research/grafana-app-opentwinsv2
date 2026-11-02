import { Edge, Node } from 'reactflow';

export const NO_TYPE = '(no type)';

export const typesOf = (n: Node): string[] => (n.data?.types?.length ? n.data.types : [NO_TYPE]);
export const predicateOf = (e: Edge): string => String(e.label ?? '');

/**
 * Filtros de visualización: un nodo se oculta si TODOS sus tipos están ocultos;
 * una arista, si su predicado está oculto o si alguno de sus extremos lo está.
 * No modifica el estado: solo decide qué se pinta.
 */
export function applyViewFilters(
  nodes: Node[], edges: Edge[], hiddenTypes: string[], hiddenPredicates: string[]
): { nodes: Node[]; edges: Edge[] } {
  if (!hiddenTypes.length && !hiddenPredicates.length) { return { nodes, edges }; }

  const types = new Set(hiddenTypes);
  const predicates = new Set(hiddenPredicates);
  const shownNodes = types.size ? nodes.filter(n => !typesOf(n).every(t => types.has(t))) : nodes;
  const shownIds = new Set(shownNodes.map(n => n.id));
  const shownEdges = edges.filter(e =>
    !predicates.has(predicateOf(e)) && shownIds.has(e.source) && shownIds.has(e.target));

  return { nodes: shownNodes, edges: shownEdges };
}
