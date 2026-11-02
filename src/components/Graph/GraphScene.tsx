import { SceneObjectBase, SceneObjectState } from "@grafana/scenes";
import { NodeChange, applyNodeChanges, Edge, Node } from 'reactflow'; import { applyElkLayout, computeRemoval, findTargetNode, getExpandedGraph, highlightGraphSelection } from "./utils/ontologyParser";
import { GraphRenderer } from "./GraphRenderer";
import { GraphManager } from "./GraphManager";
import { GraphIndex } from "./utils/graphIndex";
import { routeEdges } from "./utils/edgeRouting";
import { Bend } from "./edges/edgeGeometry";
import { applyViewFilters, typesOf } from "./utils/viewFilters";

export interface GraphState extends SceneObjectState {
    selectedNodeId: string | null;
    allNodes: Node[];
    allEdges: Edge[];
    nodes: Node[];
    edges: Edge[];
    hiddenTypes: string[];        // filtros de visualización (no alteran nodes/edges)
    hiddenPredicates: string[];
}

export const SHOW_ALL_MAX_NODES = 300;

export class GraphScene extends SceneObjectBase<GraphState> {
    protected manager?: GraphManager;
    static Component = GraphRenderer;

    protected index?: GraphIndex;
    public setIndex = (index?: GraphIndex) => { this.index = index; };
    public getIndex = () => this.index;
    private busy = false;

    constructor(initialState: Partial<GraphState>) {
        super({
            ...initialState,
            selectedNodeId: null,
            allNodes: [],
            allEdges: [],
            nodes: [],
            edges: [],
            hiddenTypes: [],
            hiddenPredicates: []
        });
    }

    public setManager = (manager: GraphManager) => {
        this.manager = manager;
    }

    public showAll = async () => {
        const index = this.index;
        if (!index || this.busy || this.state.allNodes.length > SHOW_ALL_MAX_NODES) { return; }

        this.busy = true;
        this.manager!.setLoadingTrue();
        try {
            const { allNodes, allEdges, nodes } = this.state;
            const current = new Map(nodes.map(n => [n.id, n]));

            // los nuevos nacen cerca de un vecino visible (o en el centro) y luego se animan
            const cx = nodes.length ? nodes.reduce((s, n) => s + n.position.x, 0) / nodes.length : 0;
            const cy = nodes.length ? nodes.reduce((s, n) => s + n.position.y, 0) / nodes.length : 0;
            const startPos = (id: string) => {
                for (const e of index.incoming.get(id) ?? []) {
                    const p = current.get(e.source);
                    if (p) { return { ...p.position }; }
                }
                return { x: cx, y: cy };
            };

            // se conservan las instancias existentes (tienen el tamaño medido)
            const merged = allNodes.map(n =>
                current.get(n.id)
                    ? { ...current.get(n.id)!, data: { ...current.get(n.id)!.data, hiddenChildren: 0, expanded: true } }
                    : { ...n, position: startPos(n.id), data: { ...n.data, hiddenChildren: 0, expanded: true } }
            );

            const laid = await applyElkLayout(merged, allEdges);
            this.setState({ nodes: merged, edges: allEdges });
            await this.animateTo(new Map(laid.map(n => [n.id, n.position])));
            this.selectNode(this.state.selectedNodeId);   // reaplica el resaltado
        } finally {
            this.busy = false;
            this.manager!.setLoadingFalse();
        }
    };

    private animateTo(targets: Map<string, { x: number; y: number }>, duration = 350): Promise<void> {
        // En grafos grandes, 60 renders por segundo son demasiados: salta directamente
        if (this.state.nodes.length > 400) {
            this.setState({ nodes: this.state.nodes.map(n => ({ ...n, position: targets.get(n.id) ?? n.position })) });
            this.reroute();
            return Promise.resolve();
        }
        const from = new Map(this.state.nodes.map(n => [n.id, n.position]));
        const t0 = performance.now();

        return new Promise(resolve => {
            const step = (now: number) => {
                const t = Math.min(1, (now - t0) / duration);
                const k = 1 - Math.pow(1 - t, 3); // easeOutCubic
                this.setState({
                    // partimos de this.state.nodes para conservar width/height medidos por React Flow
                    nodes: this.state.nodes.map(n => {
                        const a = from.get(n.id) ?? n.position;
                        const b = targets.get(n.id) ?? a;
                        return { ...n, position: { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k } };
                    }),
                });
                if (t < 1) { requestAnimationFrame(step); } else { this.reroute(); resolve(); }
            };
            requestAnimationFrame(step);
        });
    }

    // Recalcula las curvaturas automáticas para que las aristas no atraviesen nodos
    private reroute() {
        // los nodos ocultos por filtro no cuentan como obstáculos
        const { nodes } = applyViewFilters(this.state.nodes, [], this.state.hiddenTypes, []);
        const edges = routeEdges(nodes, this.state.edges);
        if (edges !== this.state.edges) { this.setState({ edges }); }
    }

    public setEdgeBend = (edgeId: string, bend: Bend | null) => {
        this.setState({
            edges: this.state.edges.map(e => (e.id === edgeId ? { ...e, data: { ...e.data, bend: bend ?? undefined } } : e)),
        });
        if (!bend) { this.reroute(); }
    };

    private setFilters(hiddenTypes: string[], hiddenPredicates: string[]) {
        this.setState({ hiddenTypes, hiddenPredicates });
        const selected = this.state.selectedNodeId;
        if (selected) {
            const node = this.state.nodes.find(n => n.id === selected);
            const shown = node && applyViewFilters([node], [], hiddenTypes, []).nodes.length > 0;
            if (!shown) { this.selectNode(null); }
        }
        this.reroute();
    }

    private static toggled = (list: string[], item: string) =>
        (list.includes(item) ? list.filter(i => i !== item) : [...list, item]);

    public toggleType = (type: string) =>
        this.setFilters(GraphScene.toggled(this.state.hiddenTypes, type), this.state.hiddenPredicates);
    public togglePredicate = (predicate: string) =>
        this.setFilters(this.state.hiddenTypes, GraphScene.toggled(this.state.hiddenPredicates, predicate));
    public setTypesHidden = (types: string[]) => this.setFilters(types, this.state.hiddenPredicates);
    public setPredicatesHidden = (predicates: string[]) => this.setFilters(this.state.hiddenTypes, predicates);

    // Handle React Flow node changes
    onNodesChange = (changes: NodeChange[]) => {
        this.setState({ nodes: applyNodeChanges(changes, this.state.nodes) });
        // al soltar un nodo o al medirse por primera vez
        if (changes.some(c => (c.type === 'position' && c.dragging === false) || c.type === 'dimensions')) {
            this.reroute();
        }
    };

    /**
     * Selects a node, dims unrelated nodes, and highlights connected edges.
     */
    selectNode = (nodeId: string | null) => {
        const { nodes, edges } = this.state;
        const { nodes: highlightedNodes, edges: highlightedEdges } = highlightGraphSelection(nodeId, nodes, edges);

        this.setState({ selectedNodeId: nodeId, edges: highlightedEdges, nodes: highlightedNodes });
    };

    private async expandStep(nodeId: string, revealId?: string, predicate?: string) {
        const { nodes, edges } = this.state;
        const result = await getExpandedGraph(nodeId, nodes, edges, this.index!, revealId, predicate);
        if (!result.hasChanges) { return; }
        this.setState({ nodes: result.nodes, edges: result.edges }); // los nuevos nacen sobre el padre
        await this.animateTo(result.positions!);
    }

    async expandNode(nodeId: string, predicate?: string) {
        if (this.busy) { return; }          // evita pisarse con clics rápidos durante el layout
        this.busy = true;
        try {
            await this.expandStep(nodeId, undefined, predicate);
            this.selectNode(this.state.selectedNodeId);
        } finally {
            this.busy = false;
        }
    }

    public relayout = async () => {
        if (this.busy) { return; }
        this.busy = true;
        try {
            const laid = await applyElkLayout(this.state.nodes, this.state.edges);
            // las curvaturas hechas a mano no tienen sentido con el nuevo layout
            this.setState({ edges: this.state.edges.map(e => (e.data?.bend ? { ...e, data: { ...e.data, bend: undefined } } : e)) });
            await this.animateTo(new Map(laid.map(n => [n.id, n.position])));
        } finally {
            this.busy = false;
        }
    };

    private async addDetachedNode(id: string) {
        const index = this.index!;
        const node = index.nodesById.get(id);
        if (!node) { return; }

        const nodes = [...this.state.nodes, node];
        const ids = new Set(nodes.map(n => n.id));
        const known = new Set(this.state.edges.map(e => e.id));
        const extra = [...(index.outgoing.get(id) ?? []), ...(index.incoming.get(id) ?? [])]
            .filter(e => ids.has(e.source) && ids.has(e.target) && !known.has(e.id));

        const edges = [...this.state.edges, ...extra];
        this.setState({ nodes: await applyElkLayout(nodes, edges), edges });
        this.reroute();
    }

    private async removeFromGraph(nodeId: string, mode: 'children' | 'node') {
        if (this.busy || !this.index) { return; }
        const { removed, patches } = computeRemoval(nodeId, this.state.nodes, this.index, mode);
        if (removed.size === 0) { return; }

        this.busy = true;
        try {
            const anchor = this.state.nodes.find(n => n.id === nodeId)!;
            const sliding = new Map([...removed].filter(id => id !== nodeId).map(id => [id, anchor.position]));
            if (sliding.size > 0) { await this.animateTo(sliding, 250); }

            const nodes = this.state.nodes
                .filter(n => !removed.has(n.id))
                .map(n => (patches.has(n.id) ? { ...n, data: { ...n.data, ...patches.get(n.id) } } : n));
            const edges = this.state.edges.filter(e => !removed.has(e.source) && !removed.has(e.target));
            const selected = this.state.selectedNodeId;
            this.setState({ nodes, edges });
            this.reroute();
            this.selectNode(selected && removed.has(selected) ? null : selected);
        } finally {
            this.busy = false;
        }
    }

    collapseNode(nodeId: string) { return this.removeFromGraph(nodeId, 'children'); }
    hideNode(nodeId: string) { return this.removeFromGraph(nodeId, 'node'); }

    async navigateToNode(nodeId: string) {
        const index = this.index;
        if (!index) { return; }
        const target = findTargetNode(nodeId, index);
        if (!target) { return; }

        this.manager!.setLoadingTrue();
        try {
            if (!this.state.nodes.some(n => n.id === target.id)) {
                const visibleIds = new Set(this.state.nodes.map(n => n.id));
                const path = findPathFromVisible(target.id, visibleIds, index);

                if (path) {
                    for (let i = 0; i < path.length; i++) {
                        const revealId = path[i + 1] ?? target.id;   // siguiente salto del camino
                        await this.expandStep(path[i], revealId);
                    }
                } else {
                    await this.addDetachedNode(target.id);        // ver d)
                }
            }
            // si el destino está oculto por el filtro de tipos, se vuelven a mostrar sus tipos
            const { hiddenTypes } = this.state;
            if (hiddenTypes.length && !applyViewFilters([target], [], hiddenTypes, []).nodes.length) {
                const types = new Set(typesOf(target));
                this.setFilters(hiddenTypes.filter(t => !types.has(t)), this.state.hiddenPredicates);
            }
            this.selectNode(target.id);
        } finally {
            this.manager!.setLoadingFalse();
        }
    }
}

export function findPathFromVisible(
    targetId: string,
    visibleIds: Set<string>,
    index: GraphIndex
): string[] | null {
    const nextTowardTarget = new Map<string, string>(); // nodo -> siguiente nodo hacia el objetivo
    const seen = new Set([targetId]);
    const queue = [targetId];

    for (let head = 0; head < queue.length; head++) {
        const current = queue[head];
        for (const e of index.incoming.get(current) ?? []) {
            const parent = e.source;
            if (seen.has(parent)) { continue; }   // también corta los ciclos
            seen.add(parent);
            nextTowardTarget.set(parent, current);

            if (visibleIds.has(parent)) {
                // reconstruir: ancestro visible -> ... -> padre directo del objetivo
                const path = [parent];
                let cur = parent;
                while (nextTowardTarget.get(cur) !== targetId) {
                    cur = nextTowardTarget.get(cur)!;
                    path.push(cur);
                }
                return path;
            }
            queue.push(parent);
        }
    }
    return null; // sin ancestro visible (raíz oculta, nodo aislado...)
}
