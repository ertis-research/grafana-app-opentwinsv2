import { SceneObjectBase, SceneObjectState } from '@grafana/scenes';
import { NodeChange, applyNodeChanges, Edge, Node } from 'reactflow';
import { ontologyService } from 'services/ontologyService';
import { OntologyGraphSceneRenderer } from './OntologyRenderer';
import { getAppEvents } from '@grafana/runtime';
import { AppEvents } from '@grafana/data';
import { JsonLdGraph } from 'types/jsonLd.types';
import { findTargetNode, getExpandedGraph, highlightGraphSelection, parseOntologyGraph } from 'components/Graph/utils/ontologyParser';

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
      this.fetchOntologies(true);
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
      this.fetchOntologies(true);
    } catch (err) {
      this.setState({ deletingOntology: false, error: 'Deletion Error: ' + String(err) });
      appEvents.publish({
        type: AppEvents.alertError.name,
        payload: ['Failed to delete ontology', String(err)],
      });
    }
  }

  /**
   * Loads a specific ontology and parses it into a graph layout using the external parser.
   */
  async loadOntology(ontologyId: string) {
    this.setState({
      loadingGraph: true, error: null, nodes: [], edges: [], allNodes: [], allEdges: [],
      selectedOntologyId: ontologyId, selectedNodeId: null, rawJsonLd: null,
    });

    try {
      const jsonld: JsonLdGraph = await ontologyService.getOntologyByIdJsonLd(ontologyId);
      
      const { allNodes, allEdges, initialNodes, initialEdges } = await parseOntologyGraph(jsonld);

      this.setState({ 
        allNodes, 
        allEdges, 
        nodes: initialNodes, 
        edges: initialEdges, 
        loadingGraph: false, 
        rawJsonLd: jsonld 
      });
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
    const { nodes: highlightedNodes, edges: highlightedEdges } = highlightGraphSelection(nodeId, nodes, edges);
    
    this.setState({ selectedNodeId: nodeId, edges: highlightedEdges, nodes: highlightedNodes });
  };

  /**
   * Expands a node to reveal its hidden children.
   */
  async expandNode(nodeId: string) {
    const { allNodes, allEdges, nodes } = this.state;
    this.setState({ loadingGraph: true });
    
    const result = await getExpandedGraph(nodeId, nodes, allNodes, allEdges);

    if (result.hasChanges) {
      this.setState({ nodes: result.nodes, edges: result.edges, loadingGraph: false });
    } else {
      this.setState({ nodes: result.nodes, loadingGraph: false });
    }
  }

  /**
   * Navigates to a specific node (used when clicking types/relations in the details pane).
   * It expands the node if it's hidden and selects it.
   */
  async navigateToNode(nodeId: string) {
    const targetNode = findTargetNode(nodeId, this.state.allNodes);
    
    if (targetNode) {
      const isRendered = this.state.nodes.some(n => n.id === targetNode.id);
      if (!isRendered) {
        const parentEdges = this.state.allEdges.filter(e => e.target === targetNode.id);
        for (const edge of parentEdges) {
            await this.expandNode(edge.source);
        }
      }
      this.selectNode(targetNode.id);
    }
  }
}
