import { Edge, Node } from "reactflow";

export interface SearchEntry {
  id: string;
  label: string;
  description: string;
  labelLower: string;
  textLower: string;
}

export interface GraphIndex {
  nodesById: Map<string, Node>;
  nodesByLabel: Map<string, Node>;   // solo para buscador / fallback
  outgoing: Map<string, Edge[]>;
  incoming: Map<string, Edge[]>;
  instancesByType: Map<string, string[]>;   // IRI del tipo -> nodos que lo tienen como @type
  searchEntries: SearchEntry[];
}

export function buildIndex(allNodes: Node[], allEdges: Edge[]): GraphIndex {
  const { outgoing, incoming } = buildAdjacency(allEdges);
  const nodesById = new Map(allNodes.map(n => [n.id, n]));
  const nodesByLabel = new Map<string, Node>();
  const searchEntries: SearchEntry[] = [];
  const instancesByType = new Map<string, string[]>();

  for (const n of allNodes) {
    for (const t of (n.data?.typeIds ?? []) as string[]) {
      if (!instancesByType.has(t)) { instancesByType.set(t, []); }
      instancesByType.get(t)!.push(n.id);
    }

    const label = String(n.data?.label ?? n.id);
    if (!nodesByLabel.has(label)) { nodesByLabel.set(label, n); }

    const types: string[] = n.data?.types ?? [];
    const thingId: string = n.data?.thingId ?? '';
    searchEntries.push({
      id: n.id,
      label,
      description: [types.join(', '), thingId || n.id].filter(Boolean).join(' · '),
      labelLower: label.toLowerCase(),
      textLower: `${label} ${n.id} ${types.join(' ')} ${thingId}`.toLowerCase(),
    });
  }
  searchEntries.sort((a, b) => (a.labelLower < b.labelLower ? -1 : a.labelLower > b.labelLower ? 1 : 0));

  return { nodesById, nodesByLabel, outgoing, incoming, instancesByType, searchEntries };
}

export function searchNodes(index: GraphIndex, query: string, limit = 50): SearchEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) { return index.searchEntries.slice(0, limit); }

  const starts: SearchEntry[] = [];
  const contains: SearchEntry[] = [];
  const other: SearchEntry[] = [];
  for (const e of index.searchEntries) {
    if (e.labelLower.startsWith(q)) { starts.push(e); }
    else if (e.labelLower.includes(q)) { contains.push(e); }
    else if (e.textLower.includes(q)) { other.push(e); }
    if (starts.length >= limit) { break; }
  }
  return [...starts, ...contains, ...other].slice(0, limit);
}

export function buildAdjacency(allEdges: Edge[]) {
  const outgoing = new Map<string, Edge[]>();
  const incoming = new Map<string, Edge[]>();
  for (const e of allEdges) {
    if (!outgoing.has(e.source)) { outgoing.set(e.source, []); }
    if (!incoming.has(e.target)) { incoming.set(e.target, []); }
    outgoing.get(e.source)!.push(e);
    incoming.get(e.target)!.push(e);
  }
  return { outgoing, incoming };
}

