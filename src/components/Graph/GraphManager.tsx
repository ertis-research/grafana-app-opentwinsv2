import { GraphScene } from "./GraphScene";
import { ListSplitScene } from "pages/listsplitview/ListSplitScene";
import { parseOntologyGraph } from "./utils/ontologyParser";

export class GraphManager {
    private readonly graphModel: GraphScene;
    private mainModel: ListSplitScene;

    constructor(graphModel: GraphScene, mainModel: ListSplitScene) {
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

    public initializeGraphElementsFromJsonLd = async (jsonld: any) => {
        console.log('Initializing graph elements from JSON-LD');
        const { allNodes, allEdges, initialNodes, initialEdges, index } = await parseOntologyGraph(jsonld);
        console.log('Parsed graph elements:', { allNodes, allEdges, initialNodes, initialEdges, index });
        this.graphModel.setIndex(index);                                  // el índice sale del parser
        this.graphModel.setState({
            allNodes, allEdges, nodes: initialNodes, edges: initialEdges, hiddenTypes: [], hiddenPredicates: [],
        });
    };
}
