import { SceneObjectBase, SceneObjectState } from "@grafana/scenes";
import { NodeChange, applyNodeChanges, Edge, Node } from 'reactflow';import { findTargetNode, getExpandedGraph, highlightGraphSelection } from "./utils/ontologyParser";
import { GraphRenderer } from "./GraphRenderer";
import { GraphManager } from "./GraphManager";

export interface GraphState extends SceneObjectState {
    selectedNodeId: string | null;
    allNodes: Node[];
    allEdges: Edge[];
    nodes: Node[];
    edges: Edge[];
}

export class GraphScene extends SceneObjectBase<GraphState> {
    protected manager?: GraphManager;
    static Component = GraphRenderer;
    constructor(initialState: Partial<GraphState>){
        super({...initialState,
            selectedNodeId: null,
            allNodes: [],
            allEdges: [],
            nodes: [],
            edges: []
        });
    }

    public setManager = (manager: GraphManager) => {
        this.manager = manager;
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
        // this.setState({ loadingGraph: true });
        this.manager!.setLoadingTrue();

        const result = await getExpandedGraph(nodeId, nodes, allNodes, allEdges);

        if (result.hasChanges) {
        this.setState({ nodes: result.nodes, edges: result.edges});
        } else {
        this.setState({ nodes: result.nodes});
        }
        this.manager!.setLoadingFalse();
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