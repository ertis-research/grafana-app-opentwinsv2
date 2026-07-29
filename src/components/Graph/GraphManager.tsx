import { GraphScene } from "./GraphScene";
import { ListSplitScene } from "pages/listsplitview/ListSplitScene";
import { parseOntologyGraph } from "./utils/ontologyParser";

export class GraphManager {
    private readonly graphModel: GraphScene;
    private mainModel: ListSplitScene;

    constructor (graphModel: GraphScene, mainModel: ListSplitScene){
        this.graphModel = graphModel;
        this.mainModel = mainModel;
    }

    public setLoadingTrue = () => {
        this.mainModel.setState({loadingView: true});
    }

    public setLoadingFalse = () => {
        this.mainModel.setState({loadingView: false});
    }

    public emptyGraphElements = () => {
        this.graphModel.setState({
            nodes: [], 
            edges: [], 
            allNodes: [], 
            allEdges: [],
        })
    }

    public initializeGraphElementsFromJsonLd = async (jsonld: any) => {
        const { allNodes, allEdges, initialNodes, initialEdges } = await parseOntologyGraph(jsonld);
        this.graphModel.setState({
            allNodes,
            allEdges,
            nodes: initialNodes,
            edges: initialEdges,
        });
    }

}