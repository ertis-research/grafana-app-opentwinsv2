import { SceneObjectBase, SceneObjectState } from '@grafana/scenes';
import { NodeChange, applyNodeChanges, Edge, Node } from 'reactflow';
import { getAppEvents, locationService } from '@grafana/runtime';
import { AppEvents } from '@grafana/data';
import { JsonLdGraph } from 'types/jsonLd.types';
import { findTargetNode, getExpandedGraph, highlightGraphSelection, parseOntologyGraph } from 'components/Graph/utils/ontologyParser';
import { TwinsListSceneRenderer } from './TwinsListRenderer';
import { ItemTwin, twinsService } from 'services/twinsService';
import pluginJson from 'plugin.json';

export interface TwinsListSceneState extends SceneObjectState {
  // Pagination and Search State
  twinsList: ItemTwin[];
  page: number;
  pageSize: number;
  searchQuery: string;
  hasMore: boolean;
  loadingList: boolean;

  // Graph State
  selectedTwinId: string | null;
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
  deletingTwin: boolean;
}

export class TwinsListScene extends SceneObjectBase<TwinsListSceneState> {
  static Component = TwinsListSceneRenderer;

  constructor(initialState: Partial<TwinsListSceneState> = {}) {
    super({
      ...initialState,
      twinsList: [],
      page: 1,
      pageSize: 20,
      searchQuery: '',
      hasMore: true,
      loadingList: false,

      selectedTwinId: null,
      selectedNodeId: null,
      allNodes: [],
      allEdges: [],
      nodes: [],
      edges: [],

      loadingGraph: false,
      error: null,
      rawJsonLd: null,
      uploadingFile: false,
      deletingTwin: false,
    });

    this.addActivationHandler(() => {
      this.fetchTwins(true);
    });
  }

  /**
   * Fetches twins based on current pagination and search state.
   * @param reset - If true, resets pagination to page 1 and clears current list.
   */
  async fetchTwins(reset = false) {
    const { page, pageSize, searchQuery, twinsList: twinsList, loadingList, hasMore } = this.state;

    if (loadingList || (!hasMore && !reset)) { return; }

    const currentPage = reset ? 1 : page;
    this.setState({ loadingList: true, error: null });

    const appEvents = getAppEvents();

    try {
      const data = await twinsService.getTwins({
        page: currentPage,
        pageSize,
        search: searchQuery
      });

      const newItems = data.items || [];
      const isLastPage = newItems.length < pageSize;

      this.setState({
        twinsList: reset ? newItems : [...twinsList, ...newItems],
        page: currentPage + 1,
        hasMore: !isLastPage,
        loadingList: false
      });

    } catch (err) {
      this.setState({ loadingList: false, error: String(err) });
      appEvents.publish({
        type: AppEvents.alertError.name,
        payload: ['Error loading twins list', String(err)],
      });
    }
  }

  /**
   * Updates the search query and triggers a fresh fetch of the twins list.
   */
  setSearchQuery = (query: string) => {
    this.setState({ searchQuery: query });
    this.fetchTwins(true);
  };

  /**
   * Deletes the currently selected twin.
   */
  async deleteTwin() {
    const { selectedTwinId: selectedTwinId } = this.state;
    if (!selectedTwinId) { return; }

    this.setState({ deletingTwin: true, error: null });
    const appEvents = getAppEvents();
    try {
      await twinsService.deleteTwin(selectedTwinId);
      this.setState({
        deletingTwin: false,
        selectedTwinId: null,
        twinsList: this.state.twinsList.filter(o => o.thingId !== selectedTwinId),
        nodes: [],
        edges: [],
        rawJsonLd: null
      });
      appEvents.publish({
        type: AppEvents.alertSuccess.name,
        payload: ['Twin deleted', `ID: ${selectedTwinId}`],
      });
      this.fetchTwins(true);
    } catch (err) {
      this.setState({ deletingTwin: false, error: 'Deletion Error: ' + String(err) });
      appEvents.publish({
        type: AppEvents.alertError.name,
        payload: ['Failed to delete twin', String(err)],
      });
    }
  }

  /**
   * Loads a specific twin and parses it into a graph layout using the external parser.
   */
  async loadTwin(twinId: string) {
    this.setState({
      loadingGraph: true, error: null, nodes: [], edges: [], allNodes: [], allEdges: [],
      selectedTwinId: twinId, selectedNodeId: null, rawJsonLd: null,
    });

    try {
      const jsonld: any = await twinsService.getTwinByIdJsonLd(twinId);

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

  navigateToNew (e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault(); // Prevent full page reload
    locationService.push(`/a/${pluginJson.id}/twins/new`);
  };
}
