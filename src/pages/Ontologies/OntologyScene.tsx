import { SceneObjectBase, SceneObjectState } from '@grafana/scenes';
import { NodeChange, applyNodeChanges, Edge, MarkerType, Node } from 'reactflow';
import ELK from 'elkjs/lib/elk.bundled.js';
import { ontologyService } from 'services/ontologyService';
import { edgesFromNode, extractProperties, getBestLabel, labelFromId, typeColor } from './ontologiesUtils';
import { OntologyGraphSceneRenderer } from './OntologyRenderer';
import { getAppEvents } from '@grafana/runtime';
import { AppEvents } from '@grafana/data';
import { NodeType } from 'components/Graph/nodes/nodeTypes';
import { JsonLdGraph, JsonLdNode } from 'types/jsonLd.types';

const elk = new ELK();

export interface OntologySceneState extends SceneObjectState {
  // Pagination and Search State
  ontologyList: any[];
  page: number;
  pageSize: number;
  searchQuery: string;
  hasMore: boolean;
  loadingList: boolean;
  
  // Graph State
  selectedOntologyId: string | null;
  selectedNodeId: string | null;
  allNodes: Node[];
  allEdges: Edge[];
  nodes: Node[];
  edges: Edge[];
  
  // App Status State
  loadingGraph: boolean;
  error: string | null;
  rawJsonLd: JsonLdGraph | null;
  uploadingFile: boolean;
  deletingOntology: boolean;
}

export class OntologyScene extends SceneObjectBase<OntologySceneState> {
  static Component = OntologyGraphSceneRenderer;

  constructor(initialState: Partial<OntologySceneState> = {}) {
    super({
      ...initialState,
      ontologyList: [],
      page: 1,
      pageSize: 20,
      searchQuery: '',
      hasMore: true,
      loadingList: false,

      selectedOntologyId: null,
      selectedNodeId: null,
      allNodes: [],
      allEdges: [],
      nodes: [],
      edges: [],
      
      loadingGraph: false,
      error: null,
      rawJsonLd: null,
      uploadingFile: false,
      deletingOntology: false,
    });

    this.addActivationHandler(() => {
      this.fetchOntologies(true);
    });
  }

  /**
   * Fetches ontologies based on current pagination and search state.
   * @param reset - If true, resets pagination to page 1 and clears current list.
   */
  async fetchOntologies(reset = false) {
    const { page, pageSize, searchQuery, ontologyList, loadingList, hasMore } = this.state;
    
    if (loadingList || (!hasMore && !reset)) { return; }

    const currentPage = reset ? 1 : page;
    this.setState({ loadingList: true, error: null });

    const appEvents = getAppEvents();

    try {
      // Assuming ontologyService accepts these parameters for server-side pagination and filtering
      const data = await ontologyService.getOntologies({ 
        page: currentPage, 
        pageSize, 
        search: searchQuery 
      });
      
      const newItems = data.items || [];
      const isLastPage = newItems.length < pageSize;

      this.setState({ 
        ontologyList: reset ? newItems : [...ontologyList, ...newItems],
        page: currentPage + 1,
        hasMore: !isLastPage,
        loadingList: false 
      });

    } catch (err) {
      this.setState({ loadingList: false, error: String(err) });
      appEvents.publish({
        type: AppEvents.alertError.name,
        payload: ['Error loading ontology list', String(err)],
      });
    }
  }

  /**
   * Updates the search query and triggers a fresh fetch of the ontology list.
   */
  setSearchQuery = (query: string) => {
    this.setState({ searchQuery: query });
    this.fetchOntologies(true);
  };

  /**
   * Uploads a new TTL file and refreshes the ontology list.
   */
  async uploadTTL(id: string, file: File) {
    this.setState({ uploadingFile: true, error: null });
    const appEvents = getAppEvents();
    try {
      await ontologyService.postOntology(id, file);
      this.setState({ uploadingFile: false });
      appEvents.publish({
        type: AppEvents.alertSuccess.name,
        payload: ['Ontology uploaded successfully', `ID: ${id}`],
      });
      this.fetchOntologies(true); // Refresh list
    } catch (err) {
      this.setState({ uploadingFile: false });
      console.log('Upload error:', err);
      appEvents.publish({
        type: AppEvents.alertError.name,
        payload: ['Failed to upload ontology', String(err)],
      });
    }
  }

  /**
   * Deletes the currently selected ontology.
   */
  async deleteOntology() {
    const { selectedOntologyId } = this.state;
    if (!selectedOntologyId) { return; }

    this.setState({ deletingOntology: true, error: null });
    const appEvents = getAppEvents();
    try {
      // Assuming ontologyService has a delete method
      await ontologyService.deleteOntology(selectedOntologyId);
      this.setState({ 
        deletingOntology: false, 
        selectedOntologyId: null,
        ontologyList: this.state.ontologyList.filter(o => o.id !== selectedOntologyId),
        nodes: [],
        edges: [],
        rawJsonLd: null
      });
      appEvents.publish({
        type: AppEvents.alertSuccess.name,
        payload: ['Ontology deleted', `ID: ${selectedOntologyId}`],
      });
      this.fetchOntologies(true); // Refresh list
    } catch (err) {
      this.setState({ deletingOntology: false, error: 'Deletion Error: ' + String(err) });
      appEvents.publish({
        type: AppEvents.alertError.name,
        payload: ['Failed to delete ontology', String(err)],
      });
    }
  }

  /**
   * Loads a specific ontology and parses it into a graph layout.
   */
  async loadOntology(ontologyId: string) {
    this.setState({
      loadingGraph: true, error: null, nodes: [], edges: [], allNodes: [], allEdges: [],
      selectedOntologyId: ontologyId, selectedNodeId: null, rawJsonLd: null,
    });

    try {
      const jsonld: JsonLdGraph = await ontologyService.getOntologyByIdJsonLd(ontologyId);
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

      const INITIAL_LOAD = 40;
      let initialNodes = allNodes.slice(0, INITIAL_LOAD);
      const initialNodeIds = new Set(initialNodes.map(n => n.id));
      const initialEdges = allEdges.filter(e => initialNodeIds.has(e.source) && initialNodeIds.has(e.target));

      initialNodes = await this.applyElkLayout(initialNodes, initialEdges);

      this.setState({ allNodes, allEdges, nodes: initialNodes, edges: initialEdges, loadingGraph: false, rawJsonLd: jsonld });
    } catch (err) {
      this.setState({ loadingGraph: false, error: String(err) });
    }
  }

  // Handle React Flow node changes
  onNodesChange = (changes: NodeChange[]) => {
    this.setState({ nodes: applyNodeChanges(changes, this.state.nodes) });
  };

  /**
   * Selects a node, dims unrelated nodes, and highlights connected edges.
   */
  selectNode = (nodeId: string | null) => {
    const { nodes, edges } = this.state;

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

    this.setState({ selectedNodeId: nodeId, edges: highlightedEdges, nodes: highlightedNodes });
  };

  /**
   * Expands a node to reveal its hidden children.
   */
  async expandNode(nodeId: string) {
    const { allNodes, allEdges, nodes } = this.state;
    let updatedNodes = nodes.map(n => n.id === nodeId ? { ...n, data: { ...n.data, expanded: true } } : n);

    const outgoingEdges = allEdges.filter(e => e.source === nodeId);
    const targetIds = new Set(outgoingEdges.map(e => e.target));
    const currentlyVisibleIds = new Set(updatedNodes.map(n => n.id));

    const newNodesToRender = allNodes.filter(n => targetIds.has(n.id) && !currentlyVisibleIds.has(n.id));

    if (newNodesToRender.length > 0) {
      updatedNodes = [...updatedNodes, ...newNodesToRender];
      const updatedVisibleIds = new Set(updatedNodes.map(n => n.id));
      const updatedEdges = allEdges.filter(e => updatedVisibleIds.has(e.source) && updatedVisibleIds.has(e.target));

      this.setState({ loadingGraph: true });
      const layoutedNodes = await this.applyElkLayout(updatedNodes, updatedEdges);
      this.setState({ nodes: layoutedNodes, edges: updatedEdges, loadingGraph: false });
    } else {
      this.setState({ nodes: updatedNodes });
    }
  }

  /**
   * Navigates to a specific node (used when clicking types/relations in the details pane).
   * It expands the node if it's hidden and selects it.
   */
  async navigateToNode(nodeId: string) {
    const { allNodes } = this.state;
    // Fallback: If passed a label/type instead of an ID, find the node ID first
    const targetNode = allNodes.find(n => n.id === nodeId || n.data.label === nodeId || n.data.types.includes(nodeId));
    
    if (targetNode) {
      const isRendered = this.state.nodes.some(n => n.id === targetNode.id);
      if (!isRendered) {
        // Find parents and expand them to make this node visible (Simplified logic)
        const parentEdges = this.state.allEdges.filter(e => e.target === targetNode.id);
        for (const edge of parentEdges) {
            await this.expandNode(edge.source);
        }
      }
      this.selectNode(targetNode.id);
    }
  }

  private async applyElkLayout(nodes: Node[], edges: Edge[], dir = 'DOWN'): Promise<Node[]> {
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
      const layoutedNode = layoutedGraph.children?.find((n) => n.id === node.id);
      return { ...node, position: { x: layoutedNode?.x ?? 0, y: layoutedNode?.y ?? 0 } };
    });
  }
}
