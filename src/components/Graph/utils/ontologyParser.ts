import { Edge, MarkerType, Node } from 'reactflow';
import ELK from 'elkjs/lib/elk.bundled.js';
import { NodeType } from 'components/Graph/nodes/nodeTypes';
import { JsonLdGraph, JsonLdNode } from 'types/jsonLd.types';

const elk = new ELK();

// ---------------------------------------------------------------------------
// Helpers and Utilities (formerly ontologiesUtils.ts)
// ---------------------------------------------------------------------------

export function labelFromId(id: string): string {
  const hash = id.lastIndexOf('#');
  if (hash !== -1) { return id.slice(hash + 1); }
  const slash = id.lastIndexOf('/');
  if (slash !== -1) { return id.slice(slash + 1); }
  return id;
}

export function getBestLabel(node: JsonLdNode): string {
  const labelKeys = ['label', 'rdfs:label', 'skos:prefLabel', 'name', 'title'];
  for (const key of labelKeys) {
    const exactKey = Object.keys(node).find(k => k === key || k.endsWith(`#${key}`) || k.endsWith(`/${key}`));
    if (exactKey && node[exactKey]) {
      const val = node[exactKey];
      if (typeof val === 'string') { return val; }
      if (Array.isArray(val) && val.length > 0) {
        const first = val[0];
        if (typeof first === 'string') { return first; }
        if (typeof first === 'object' && first !== null && '@value' in first) { 
          return String((first as any)['@value']); 
        }
      }
      if (typeof val === 'object' && val !== null && '@value' in val) { 
        return String((val as any)['@value']); 
      }
    }
  }
  return labelFromId(node['@id']);
}

export function edgesFromNode(node: JsonLdNode): Array<{ predicate: string; target: string }> {
  const out: Array<{ predicate: string; target: string }> = [];
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith('@')) { continue; }
    const values = Array.isArray(value) ? value : [value];
    for (const v of values) {
      if (v && typeof v === 'object' && '@id' in (v as object)) {
        out.push({ predicate: key, target: (v as { '@id': string })['@id'] });
      } else if (typeof v === 'string' && v.startsWith('http')) {
        out.push({ predicate: key, target: v });
      }
    }
  }
  return out;
}

export function extractProperties(node: JsonLdNode): Record<string, any> {
  const props: Record<string, any> = {};
  const ignoredKeys = ['label', 'rdfs:label', 'skos:prefLabel', 'name', 'title'];

  for (const [key, value] of Object.entries(node)) {
    const cleanKey = labelFromId(key);
    if (key.startsWith('@') || ignoredKeys.includes(cleanKey)) { continue; }

    const values = Array.isArray(value) ? value : [value];
    const propertyValues = [];

    for (const v of values) {
      const isEdge = (v && typeof v === 'object' && '@id' in (v as object)) || 
                     (typeof v === 'string' && v.startsWith('http'));
      
      if (!isEdge) {
        if (typeof v === 'object' && v !== null && '@value' in v) {
          propertyValues.push((v as any)['@value']);
        } else {
          propertyValues.push(v);
        }
      }
    }

    if (propertyValues.length > 0) {
      props[cleanKey] = propertyValues.length === 1 ? propertyValues[0] : propertyValues.join(', ');
    }
  }
  return props;
}

const COLORS = [
  '#4fc3f7', '#81c784', '#ffb74d', '#f06292', '#ce93d8',
  '#80cbc4', '#ceba07', '#a5d6a7', '#ef9a9a', '#90caf9',
];

export function typeColor(types: string[]): string {
  if (!types.length) { return '#b0bec5'; }
  let hash = 0;
  for (const c of types[0]) { hash = (hash * 31 + c.charCodeAt(0)) & 0xffffffff; }
  return COLORS[Math.abs(hash) % COLORS.length];
}

// ---------------------------------------------------------------------------
// Graph Processing & Layout
// ---------------------------------------------------------------------------

export async function applyElkLayout(nodes: Node[], edges: Edge[], dir = 'DOWN'): Promise<Node[]> {
  const graph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': dir,
      'nodePlacement.strategy': 'SIMPLE',
      'spacing.nodeNode': '50',
      'spacing.edgeNode': '50',
      'layered.spacing.nodeNodeBetweenLayers': '80'
    },
    children: nodes.map((n) => ({ ...n, width: 180, height: 60 })),
    edges: edges.map((e) => ({ id: e.id, sources: [e.source], targets: [e.target] })),
  };

  const layoutedGraph = await elk.layout(graph);
  return nodes.map((node) => {
    const layoutedNode = layoutedGraph.children?.find((n: any) => n.id === node.id);
    return { ...node, position: { x: layoutedNode?.x ?? 0, y: layoutedNode?.y ?? 0 } };
  });
}

export async function parseOntologyGraph(jsonld: JsonLdGraph, initialLoadSize = 40) {
  const rawNodes: JsonLdNode[] = jsonld['@graph'] ?? [jsonld as unknown as JsonLdNode];
  const allNodeIds = new Set(rawNodes.map((n) => n['@id']));
  const allEdges: Edge[] = [];
  const hasChildrenMap = new Set<string>();

  // Build edges
  for (const n of rawNodes) {
    for (const { predicate, target } of edgesFromNode(n)) {
      if (allNodeIds.has(target)) {
        const edgeId = `${n['@id']}-${target}-${predicate}`;
        allEdges.push({
          id: edgeId, source: n['@id'], target, label: labelFromId(predicate),
          markerEnd: { type: MarkerType.ArrowClosed, color: '#000000' },
          style: { stroke: '#000000', transition: 'all 0.3s' },
          labelStyle: { fill: '#000000', fontSize: 11, fontWeight: 500 },
          labelBgStyle: { fill: '#afafaf', fillOpacity: 0.8 },
        });
        hasChildrenMap.add(n['@id']);
      }
    }
  }

  // Build nodes
  const allNodes: Node[] = rawNodes.map((n) => {
    const types = Array.isArray(n['@type'])
      ? (n['@type'] as string[]).map(labelFromId)
      : n['@type'] ? [labelFromId(n['@type'] as string)] : [];

    return {
      id: n['@id'], type: NodeType.ONTOLOGY, position: { x: 0, y: 0 },
      data: {
        label: getBestLabel(n), types, expanded: false, color: typeColor(types),
        hasChildren: hasChildrenMap.has(n['@id']), properties: extractProperties(n),
        rawId: n['@id'], dimmed: false,
      },
    };
  });

  let initialNodes = allNodes.slice(0, initialLoadSize);
  const initialNodeIds = new Set(initialNodes.map(n => n.id));
  const initialEdges = allEdges.filter(e => initialNodeIds.has(e.source) && initialNodeIds.has(e.target));

  initialNodes = await applyElkLayout(initialNodes, initialEdges);

  return { allNodes, allEdges, initialNodes, initialEdges };
}

export function highlightGraphSelection(nodeId: string | null, nodes: Node[], edges: Edge[]) {
  const highlightedEdges = edges.map((e) => {
    const isConnected = e.source === nodeId || e.target === nodeId;
    return {
      ...e,
      animated: isConnected,
      style: {
        ...e.style,
        stroke: isConnected ? '#4fc3f7' : '#000000',
        strokeWidth: isConnected ? 2 : 1,
        opacity: nodeId ? (isConnected ? 1 : 0.2) : 1,
      },
      labelStyle: { ...e.labelStyle, fill: isConnected ? '#fff' : '#000000' },
    };
  });

  const highlightedNodes = nodes.map((n) => {
    const isConnected = edges.some(
      e => (e.source === nodeId && e.target === n.id) || (e.target === nodeId && e.source === n.id)
    );
    return { ...n, data: { ...n.data, dimmed: nodeId ? (n.id !== nodeId && !isConnected) : false } };
  });

  return { nodes: highlightedNodes, edges: highlightedEdges };
}

export async function getExpandedGraph(nodeId: string, nodes: Node[], allNodes: Node[], allEdges: Edge[]) {
  let updatedNodes = nodes.map(n => n.id === nodeId ? { ...n, data: { ...n.data, expanded: true } } : n);

  const outgoingEdges = allEdges.filter(e => e.source === nodeId);
  const targetIds = new Set(outgoingEdges.map(e => e.target));
  const currentlyVisibleIds = new Set(updatedNodes.map(n => n.id));

  const newNodesToRender = allNodes.filter(n => targetIds.has(n.id) && !currentlyVisibleIds.has(n.id));

  if (newNodesToRender.length > 0) {
    updatedNodes = [...updatedNodes, ...newNodesToRender];
    const updatedVisibleIds = new Set(updatedNodes.map(n => n.id));
    const updatedEdges = allEdges.filter(e => updatedVisibleIds.has(e.source) && updatedVisibleIds.has(e.target));

    const layoutedNodes = await applyElkLayout(updatedNodes, updatedEdges);
    return { nodes: layoutedNodes, edges: updatedEdges, hasChanges: true };
  }

  return { nodes: updatedNodes, edges: [], hasChanges: false };
}

export function findTargetNode(nodeId: string, allNodes: Node[]): Node | undefined {
  return allNodes.find(n => n.id === nodeId || n.data.label === nodeId || n.data.types.includes(nodeId));
}
