import { SceneObjectBase, SceneObjectState } from '@grafana/scenes';
import { Node, Edge, Connection, addEdge, applyNodeChanges, applyEdgeChanges, NodeChange, EdgeChange } from 'reactflow';
import { TwinFormRenderer } from './TwinFormRenderer';

// Mock imports based on your structure
import { thingService } from 'services/thingService';
import { WoTThing } from 'types/wot.types';
import { NodeType } from 'components/Graph/nodes/nodeTypes';
import { twinsService } from 'services/twinsService';

export interface TwinPayload {
  nodes: Node[];
  edges: Edge[];
}

export interface TwinFormSceneState extends SceneObjectState {
  twinId: string;
  
  // ReactFlow state
  nodes: Node[];
  edges: Edge[];

  // Domain state
  things: WoTThing[];
  selectedThing?: WoTThing;

  // Pagination & Search state
  searchQuery: string;
  currentPage: number;
  hasMoreThings: boolean;

  // UI state
  isLoadingThings: boolean;
  isSaving: boolean;
  error?: string;

  // Preview Modal state
  isPreviewOpen: boolean;
  previewContent: string;
}

export class TwinFormScene extends SceneObjectBase<TwinFormSceneState> {
  static Component = TwinFormRenderer;
  private searchDebounceTimeout?: ReturnType<typeof setTimeout>;
  private readonly PAGE_SIZE = 20;

  public constructor(initialState: Partial<TwinFormSceneState> = {}) {
    super({
      twinId: '',
      nodes: [],
      edges: [],
      things: [],
      searchQuery: '',
      currentPage: 1,
      hasMoreThings: true,
      isLoadingThings: false,
      isSaving: false,
      isPreviewOpen: false,
      previewContent: '',
      ...initialState,
    });

    this.loadThings();
  }

  /**
   * Fetches the available Things from the ThingService.
   * @param append If true, appends results to the existing list (for pagination)
   */
  private async loadThings(append = false) {
    const { currentPage, searchQuery, things } = this.state;
    this.setState({ isLoadingThings: true, error: undefined });

    try {
      const response = await thingService.getThingsSummary({
        page: currentPage,
        pageSize: this.PAGE_SIZE,
        search: searchQuery || undefined,
      });

      const fetchedItems = response.items || [];
      const hasMore = fetchedItems.length === this.PAGE_SIZE;

      this.setState({
        things: append ? [...things, ...fetchedItems] : fetchedItems,
        hasMoreThings: hasMore,
        isLoadingThings: false
      });
    } catch (error: any) {
      this.setState({
        isLoadingThings: false,
        error: error.message || 'Failed to load Things. Please try again.'
      });
    }
  }

  /**
   * Helper que genera el JSON-LD basado en los nodos y aristas actuales.
   * Usado tanto para la previsualización como para el guardado.
   */
  private generateJsonLd() {
    const { nodes, edges } = this.state;
    const validNodes = nodes.filter(n => !n.data.isDraft || n.data.thingId?.trim());
    const activeEdges = edges.filter(e => !e.data?.disabled);
    const graph: any[] = [];

    for (let i = 0; i < validNodes.length; i++) {
      const node = validNodes[i];
      const thingDefinition: any = { "@id": node.data.thingId };
      const outgoingEdges = activeEdges.filter(e => e.source === node.id);

      for (let j = 0; j < outgoingEdges.length; j++) {
        const edge = outgoingEdges[j];
        const targetNode = validNodes.find(n => n.id === edge.target);

        if (targetNode && targetNode.data.thingId) {
          const relation: string = typeof edge.label === 'string' 
            ? edge.label 
            : (edge.data?.label ? String(edge.data.label) : 'related');

          if (!thingDefinition[relation]) {
            thingDefinition[relation] = [];
          }

          thingDefinition[relation].push({ "@id": targetNode.data.thingId });
        }
      }
      graph.push(thingDefinition);
    }

    return {
      "@context": ["https://www.w3.org/2022/wot/td/v1.1"],
      "@graph": graph
    };
  }

  /**
   * Generates a WoT JSON-LD representation using the @graph key.
   */
  public openPreview = () => {
    const twinJsonLd = this.generateJsonLd();

    this.setState({
      isPreviewOpen: true,
      previewContent: JSON.stringify(twinJsonLd, null, 2)
    });
  };

  /**
   * Closes the preview modal.
   */
  public closePreview = () => {
    this.setState({ isPreviewOpen: false });
  };

  /**
   * Handles search input with debouncing to avoid API spam.
   */
  public onSearchChange = (query: string) => {
    this.setState({ searchQuery: query, currentPage: 1, hasMoreThings: true });

    if (this.searchDebounceTimeout) {
      clearTimeout(this.searchDebounceTimeout);
    }

    this.searchDebounceTimeout = setTimeout(() => {
      this.loadThings(false);
    }, 400);
  };

  /**
   * Updates the Twin ID from the UI.
   */
  public onTwinIdChange = (id: string) => {
    this.setState({ twinId: id, error: undefined });
  };

  /**
   * Triggers fetching the next page of Things.
   */
  public loadMoreThings = () => {
    if (!this.state.isLoadingThings && this.state.hasMoreThings) {
      this.setState({ currentPage: this.state.currentPage + 1 });
      // Use setTimeout to ensure state update propagates before fetch
      setTimeout(() => this.loadThings(true), 0);
    }
  };

  /**
   * ReactFlow callback: Handles node movements, selections, and deletions.
   */
  public onNodesChange = (changes: NodeChange[]) => {
    this.setState({
      nodes: applyNodeChanges(changes, this.state.nodes),
    });
  };

  /**
   * ReactFlow callback: Handles edge selections and deletions.
   */
  public onEdgesChange = (changes: EdgeChange[]) => {
    this.setState({
      edges: applyEdgeChanges(changes, this.state.edges),
    });
  };

  /**
   * ReactFlow callback: Establishes relationships (edges) manually drawn by the user.
   */
  public onConnect = (connection: Connection) => {
    if (!connection.source || !connection.target) {
      return;
    }
    const newEdge: Edge = {
      id: `edge-${connection.source}-${connection.target}-${Date.now()}`,
      source: connection.source,
      target: connection.target,
      sourceHandle: connection.sourceHandle,
      targetHandle: connection.targetHandle,
      data: { disabled: false }
    };
    this.setState({
      edges: addEdge(newEdge, this.state.edges),
    });
  };

  /**
   * Toggles an edge between enabled and disabled (visually and logically).
   */
  public toggleEdgeStatus = (edgeId: string) => {
    this.setState({
      edges: this.state.edges.map(e => {
        if (e.id === edgeId) {
          const isDisabled = !e.data?.disabled;
          return {
            ...e,
            data: { ...e.data, disabled: isDisabled },
            animated: !isDisabled,
            // Visual feedback: Grey/Dashed when disabled, normal when enabled
            style: isDisabled ? { stroke: '#999', strokeDasharray: '5,5', opacity: 0.4 } : { opacity: 1 }
          };
        }
        return e;
      })
    });
  };

  /**
   * Selects a Thing, fetches its full Web of Things (WoT) description, 
   * and displays it in the side panel.
   */
  public selectThing = async (thing?: WoTThing) => {
    // If undefined is passed (e.g., closing the panel), clear the selection
    if (!thing) {
      this.setState({ selectedThing: undefined });
      return;
    }

    try {
      // Fetch the full Thing Description from the API
      const detailedThing = await thingService.getThingById(thing.id);

      // Update the state with the complete WoT definition
      this.setState({ selectedThing: detailedThing, error: undefined });
    } catch (error: any) {
      this.setState({ error: error.message || `Failed to fetch details for Thing: ${thing.id}` });
    }
  };

  public clearError = () => {
    this.setState({ error: undefined });
  };

  /**
   * Evaluates all nodes to automatically create edges based on WoT links.
   * Runs every time a node is added or updated.
   */
  private evaluateAutoEdges(currentNodes: Node[], currentEdges: Edge[]): Edge[] {
    // 1. Crear un índice Hash de nodos O(1)
    const nodeIndex = new Map<string, string>();
    currentNodes.forEach(n => {
      if (n.data?.thingId) {
        // Guardamos el ID completo
        nodeIndex.set(n.data.thingId, n.id);

        // Guardamos también la última parte (por si es una URI "http://.../id")
        const parts = n.data.thingId.split('/');
        nodeIndex.set(parts[parts.length - 1], n.id);
      }
    });

    // 2. Crear un Set de Edges existentes para evitar duplicados en O(1)
    const existingEdges = new Set(currentEdges.map(e => `${e.source}->${e.target}`));
    const newEdges = [...currentEdges];

    // 3. Un solo barrido lineal (O(N)) resolviendo dependencias al instante
    currentNodes.forEach(sourceNode => {
      const links = sourceNode.data?.links || [];

      links.forEach((link: any) => {
        if (!link.href) { return; }

        // Extraemos la parte final del href para el match flexible
        const hrefParts = link.href.split('/');
        const targetKey = hrefParts[hrefParts.length - 1];

        // Búsqueda instantánea O(1) sin bucles internos
        const targetNodeId = nodeIndex.get(link.href) || nodeIndex.get(targetKey);

        if (targetNodeId && sourceNode.id !== targetNodeId) {
          const edgeSignature = `${sourceNode.id}->${targetNodeId}`;

          if (!existingEdges.has(edgeSignature)) {
            newEdges.push({
              id: `edge-${sourceNode.id}-${targetNodeId}-${link.rel || 'link'}-${Date.now()}`,
              source: sourceNode.id,
              target: targetNodeId,
              label: link.rel,
              data: { disabled: false },
              animated: true,
            });
            // Añadir al Set temporal para no duplicar si el nodo tiene varios links hacia el mismo destino
            existingEdges.add(edgeSignature);
          }
        }
      });
    });

    return newEdges;
  }

  /**
   * Adds the currently selected Thing from the sidebar to the ReactFlow canvas.
   */
  public addSelectedThingToTwin = () => {
    const { selectedThing, nodes, edges } = this.state;
    if (!selectedThing) { return; }

    const newNode: Node = {
      id: `node-${selectedThing.id}-${Date.now()}`,
      type: NodeType.THING,
      position: { x: 100 + Math.random() * 50, y: 100 + Math.random() * 50 },
      data: { label: selectedThing.title || selectedThing.id, thingId: selectedThing.id, properties: selectedThing.properties, links: selectedThing.links || [] },
    };

    const updatedNodes = [...nodes, newNode];
    // Automatically generate edges for the new node based on its links
    const updatedEdges = this.evaluateAutoEdges(updatedNodes, edges);

    this.setState({
      nodes: updatedNodes,
      edges: updatedEdges,
      selectedThing: undefined,
    });
  };

  /**
   * Elimina un nodo del canvas (usado si el usuario cancela la creación)
   */
  public removeNode = (nodeId: string) => {
    this.setState({
      nodes: this.state.nodes.filter(n => n.id !== nodeId),
      // Elimina cualquier edge que salga o entre a este nodo
      edges: this.state.edges.filter(e => e.source !== nodeId && e.target !== nodeId)
    });
  };

  /**
   * Actualiza el nodo cuando el usuario confirma el ID
   */
  public updateNodeData = (nodeId: string, inputValue: string) => {
    const updatedNodes = this.state.nodes.map(n =>
      n.id === nodeId
        ? { ...n, data: { ...n.data, label: inputValue, thingId: inputValue, isDraft: false } }
        : n
    );

    // Si el usuario acaba de establecer el ID de un nuevo nodo borrador, comprobamos si debe conectarse
    const updatedEdges = this.evaluateAutoEdges(updatedNodes, this.state.edges);

    this.setState({
      nodes: updatedNodes,
      edges: updatedEdges
    });
  };

  /**
   * Spawns a "Draft" node directly on the canvas. 
   */
  public addDraftNodeToCanvas = (position: { x: number; y: number } = { x: 250, y: 250 }) => {
    const { nodes } = this.state;

    const draftNode: Node = {
      id: `draft-${Date.now()}`,
      type: NodeType.THING, // Usamos el nuevo custom node
      position: position,
      data: {
        label: '',
        thingId: '',
        isDraft: true,
        properties: {},
        onSave: (id: string, newLabel: string) => this.updateNodeData(id, newLabel),
        onCancel: (id: string) => this.removeNode(id)
      },
    };

    this.setState({ nodes: [...nodes, draftNode] });
  };

  /**
   * Submits the current Twin topology to the API (ignoring disabled edges).
   */
  public saveTwin = async () => {
    const { nodes, twinId } = this.state;

    if (!twinId || !twinId.trim()) {
      this.setState({ error: 'Please provide an ID for the Twin before saving.' });
      return;
    }

    const invalidNodes = nodes.filter(n => n.data.isDraft && !n.data.thingId?.trim());
    if (invalidNodes.length > 0) {
      this.setState({ error: 'All newly created Things on the canvas must have a valid ID before saving.' });
      return;
    }

    this.setState({ isSaving: true, error: undefined });

    try {
      const twinJsonLd = this.generateJsonLd();

      // Llamada al nuevo endpoint pasándole el JSON-LD construido
      await twinsService.postTwin(twinId, twinJsonLd);
      
      this.setState({ isSaving: false });
    } catch (error: any) {
      this.setState({ isSaving: false, error: error.message || 'Error saving Twin.' });
    }
  };
}
