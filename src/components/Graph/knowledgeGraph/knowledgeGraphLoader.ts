import { KnowledgeGraphScene } from "./KnowledgeGraphScene";
import { ListSplitScene } from "pages/listsplitview/ListSplitScene";
import { parseJsonLdGraph } from "./jsonLdGraphParser";

export class KnowledgeGraphLoader {
    private readonly graphModel: KnowledgeGraphScene;
    private mainModel: ListSplitScene;

    constructor(graphModel: KnowledgeGraphScene, mainModel: ListSplitScene) {
        this.graphModel = graphModel;
        this.mainModel = mainModel;
    }

    public setLoadingTrue = () => {
        this.mainModel.setState({ loadingView: true });
    }

    public setLoadingFalse = () => {
        this.mainModel.setState({ loadingView: false });
    }

    public emptyGraphElements = () => {
        this.graphModel.setIndex(undefined);
        this.graphModel.setState({ nodes: [], edges: [], allNodes: [], allEdges: [], hiddenTypes: [], hiddenPredicates: [] });
    };

    /**
     * Parses the JSON-LD and replaces the graph contents.
     * @param signal When aborted during parsing, the result is discarded so a newer load is not overwritten.
     */
    public initializeGraphElementsFromJsonLd = async (jsonld: any, signal?: AbortSignal) => {
        console.log('Initializing graph elements from JSON-LD');
        const { allNodes, allEdges, initialNodes, initialEdges, index } = await parseJsonLdGraph(jsonld);
        if (signal?.aborted) { return; }
        console.log('Parsed graph elements:', { allNodes, allEdges, initialNodes, initialEdges, index });
        this.graphModel.setIndex(index);                                  // el índice sale del parser
        this.graphModel.setState({
            allNodes, allEdges, nodes: initialNodes, edges: initialEdges, hiddenTypes: [], hiddenPredicates: [],
        });
    };
}
