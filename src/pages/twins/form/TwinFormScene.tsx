import { SceneObjectBase, SceneObjectState } from '@grafana/scenes';
import { Node, Edge, Connection, addEdge, applyNodeChanges, applyEdgeChanges, NodeChange, EdgeChange } from 'reactflow';
import { TwinFormRenderer } from './TwinFormRenderer';

// Mock imports based on your structure
import { thingService } from 'services/thingService';
import { WoTThing } from 'types/wot.types';
import { NodeType } from 'components/Graph/nodes/nodeTypes';
import { twinsService } from 'services/twinsService';
import { getAppEvents } from '@grafana/runtime';
import { AppEvents } from '@grafana/data';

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
  isEdgeModalOpen: boolean;
  pendingConnection?: Connection;
  editingEdgeId?: string;
  pendingEdgeLabel: string;
}

export class TwinFormScene extends SceneObjectBase<TwinFormSceneState> {
  static Component = TwinFormRenderer;
  private searchDebounceTimeout?: ReturnType<typeof setTimeout>;
  private readonly PAGE_SIZE = 20;
  private appEvents = getAppEvents();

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
      isEdgeModalOpen: false,
      pendingEdgeLabel: '',
      editingEdgeId: undefined,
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
    if (!connection.source || !connection.target) { return; }
    this.setState({
      isEdgeModalOpen: true,
      pendingConnection: connection,
      editingEdgeId: undefined,
      pendingEdgeLabel: '',
    });
  };

  public onPendingEdgeLabelChange = (label: string) => {
    this.setState({ pendingEdgeLabel: label });
  };

  public openEditEdgeModal = (edgeId: string) => {
    const edge = this.state.edges.find(e => e.id === edgeId);
    if (edge) {
      this.setState({
        isEdgeModalOpen: true,
        // Si el label existe, lo ponemos en el input
        pendingEdgeLabel: typeof edge.label === 'string' ? edge.label : String(edge.label || ''),
        editingEdgeId: edgeId,
        pendingConnection: undefined // Aseguramos que estamos en modo "editar"
      });
    }
  };

  public confirmEdgeAction = () => {
    const { pendingConnection, editingEdgeId, pendingEdgeLabel, edges } = this.state;
    const label = pendingEdgeLabel.trim();

    if (!label) { return; }

    if (editingEdgeId) {
      this.setState({
        edges: edges.map(e => e.id === editingEdgeId ? { ...e, label } : e),
        isEdgeModalOpen: false,
        editingEdgeId: undefined,
        pendingEdgeLabel: ''
      });
    } else if (pendingConnection && pendingConnection.source && pendingConnection.target) {
      const newEdge: Edge = {
        id: `edge-${pendingConnection.source}-${pendingConnection.target}-${Date.now()}`,
        source: pendingConnection.source,
        target: pendingConnection.target,
        sourceHandle: pendingConnection.sourceHandle,
        targetHandle: pendingConnection.targetHandle,
        label: label,
        data: { disabled: false, isAuto: false },
        style: { strokeDasharray: 'none', opacity: 1, strokeWidth: 2 } 
      };

      this.setState({
        edges: addEdge(newEdge, edges),
        isEdgeModalOpen: false,
        pendingConnection: undefined,
        pendingEdgeLabel: ''
      });
    }
  };

  public closeEdgeModal = () => {
    this.setState({
      isEdgeModalOpen: false,
      pendingConnection: undefined,
      editingEdgeId: undefined,
      pendingEdgeLabel: ''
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
          const isAuto = e.data?.isAuto;
          return {
            ...e,
            data: { ...e.data, disabled: isDisabled },
            animated: isAuto ? !isDisabled : false,
            // Visual feedback: Grey/Dashed when disabled, normal when enabled
            style: {
              // Mantenemos el trazo dependiendo de si es auto o manual
              strokeDasharray: isAuto ? '5,5' : 'none',
              opacity: isDisabled ? 0.4 : 1,
              stroke: isDisabled ? '#999' : undefined, // Gris si está deshabilitado
              strokeWidth: 2
            }
          };
        }
        return e;
      })
    });
  };

  public deleteEdge = (edgeId: string) => {
    this.setState({
      edges: this.state.edges.filter(e => e.id !== edgeId)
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
   * Adds a single related Thing to the canvas based on its href (link).
   */
  public addRelatedThing = async (href: string) => {
    const { nodes, edges } = this.state;
    const hrefKey = href.split('/').pop() || href;

    // Si ya está en el canvas, no hacemos nada
    if (nodes.some(n => n.data.thingId === href || n.data.thingId === hrefKey)) {
      return;
    }

    try {
      // Hacemos la petición a la API asumiendo que el href es un ID válido en tu sistema
      const thingToAdd = await thingService.getThingById(href);

      const newNode: Node = {
        id: `node-${thingToAdd.id}-${Date.now()}`,
        type: NodeType.THING,
        position: { x: 150 + Math.random() * 100, y: 150 + Math.random() * 100 },
        data: {
          label: thingToAdd.title || thingToAdd.id,
          thingId: thingToAdd.id,
          properties: thingToAdd.properties,
          links: thingToAdd.links || []
        },
      };

      const updatedNodes = [...nodes, newNode];
      const updatedEdges = this.evaluateAutoEdges(updatedNodes, edges);

      this.setState({ nodes: updatedNodes, edges: updatedEdges, error: undefined });
    } catch (error: any) {
      console.log('Error adding related Thing:', error);
      this.appEvents.publish({
        type: AppEvents.alertError.name,
        payload: [`Could not add Thing from link "${href}". It might be external or not exist in the registry.`],
      });
    }
  };

  /**
   * Adds all related Things that are available in the loaded 'things' list 
   * and not yet on the canvas.
   */
  public addAllRelatedThings = async (sourceThingId: string) => {
    const { nodes, edges, things } = this.state;

    const sourceNode = nodes.find(n => n.data.thingId === sourceThingId);
    const sourceThing = sourceNode?.data || things.find(t => t.id === sourceThingId);

    if (!sourceThing || !sourceThing.links) { return; }

    const basePosition = sourceNode?.position || { x: 250, y: 250 };

    // Filtramos solo los links que NO están ya en el canvas
    const linksToFetch = sourceThing.links.filter((link: any) => {
      if (!link.href) { return false; }
      const hrefKey = link.href.split('/').pop() || link.href;
      return !nodes.some(n => n.data.thingId === link.href || n.data.thingId === hrefKey);
    });

    if (linksToFetch.length === 0) { return; }

    let newNodes: Node[] = [];
    let failedLinks: string[] = [];

    // Lanzamos todas las peticiones a la vez (Promise.all) para ser más rápidos
    await Promise.all(
      linksToFetch.map(async (link: any, index: number) => {
        try {
          const thingToAdd = await thingService.getThingById(link.href);

          // Prevenimos duplicados en la misma ráfaga de peticiones
          if (!newNodes.some(n => n.data.thingId === thingToAdd.id)) {
            newNodes.push({
              id: `node-${thingToAdd.id}-${Date.now()}-${index}`,
              type: NodeType.THING,
              position: {
                x: basePosition.x + 200 * Math.cos(index),
                y: basePosition.y + 200 * Math.sin(index)
              },
              data: {
                label: thingToAdd.title || thingToAdd.id,
                thingId: thingToAdd.id,
                properties: thingToAdd.properties,
                links: thingToAdd.links || []
              }
            });
          }
        } catch (error) {
          failedLinks.push(link.href);
        }
      })
    );

    if (newNodes.length > 0) {
      const updatedNodes = [...nodes, ...newNodes];
      const updatedEdges = this.evaluateAutoEdges(updatedNodes, edges);

      let errorMessage = undefined;
      if (failedLinks.length > 0) {
        errorMessage = `Added ${newNodes.length} related Things. Failed to load ${failedLinks.length} links (they might be external or missing).`;
      }

      this.setState({ nodes: updatedNodes, edges: updatedEdges, error: errorMessage });
    } else if (failedLinks.length > 0) {

      this.setState({
        error: `Could not add any related Things. The links might be external or missing.`
      });
    }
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
              data: { disabled: false, isAuto: true },
              animated: true,
              style: { strokeDasharray: '5,5', opacity: 1, strokeWidth: 2 },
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

  public selectNodeDetails = async (nodeId: string) => {
    const node = this.state.nodes.find(n => n.id === nodeId);
    // Si el nodo es un "Draft" sin ID asignado todavía, no hacemos nada
    if (!node || !node.data?.thingId || node.data.isDraft) {
      return;
    }

    try {
      // Reutilizamos el servicio para traer el Thing Description completo
      const detailedThing = await thingService.getThingById(node.data.thingId);
      this.setState({ selectedThing: detailedThing, error: undefined });
    } catch (error: any) {
      this.setState({ error: error.message || `Failed to fetch details for Thing: ${node.data.thingId}` });
    }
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
