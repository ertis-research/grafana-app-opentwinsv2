import { AppEvents } from "@grafana/data";
import { getAppEvents } from "@grafana/runtime";
import { SceneComponentProps } from "@grafana/scenes";
import { KnowledgeGraphLoader } from "components/Graph/knowledgeGraph/knowledgeGraphLoader";
import { KnowledgeGraphScene } from "components/Graph/knowledgeGraph/KnowledgeGraphScene";
import { ExportFormat } from "components/ExportButton/ExportButton";
import { ListSplitScene, ListSplitSceneState, PaginatedList } from "pages/listsplitview/ListSplitScene";
import React from "react";
import { ontologyService } from "services/ontologyService";
import { OntologyRenderer } from "./OntologyRenderer";

export interface OntologySceneState extends ListSplitSceneState {

}

export class OntologyScene extends ListSplitScene {
  private readonly GraphView: KnowledgeGraphScene;
  private readonly graphLoader: KnowledgeGraphLoader;

  static override Component = ({ model }: SceneComponentProps<any>) => {
    const typedModel = model as OntologyScene;
    return <OntologyRenderer model={typedModel} entity={'ontology'} graphScene={typedModel.GraphView} />
  };

  constructor(initialState: Partial<OntologySceneState>, routeBasePath?: string) {
    super('ontology', initialState, routeBasePath);
    this.GraphView = new KnowledgeGraphScene({});
    this.graphLoader = new KnowledgeGraphLoader(this.GraphView, this as unknown as ListSplitScene);
    this.GraphView.setLoader(this.graphLoader);
  }

  override fetchItems = async (params?: { page?: number; pageSize?: number; search?: string; }): Promise<PaginatedList> => {
    return await ontologyService.getOntologies(params);
  }

  override loadItem = async (id: string, signal: AbortSignal) => await this.loadOntology(id, signal);

  override deleteSelected = async () => await this.deleteOntology();

  exportOntology = async (ontologyId: string, format: ExportFormat) => {
    if (format === 'nquads') {
      throw new Error('N-Quads export is not available for ontologies');
    }
    return ontologyService.exportOntology(ontologyId, format);
  };

  override upload = async (id: string) => {

  }

  /**
   * Loads a specific ontology and parses it into a graph layout using the external parser.
   */
  async loadOntology(ontologyId: string, signal: AbortSignal) {
    this.graphLoader.emptyGraphElements();
    const jsonld: any = await ontologyService.getOntologyByIdJsonLd(ontologyId, signal);
    if (signal.aborted) { return; }

    await this.graphLoader.initializeGraphElementsFromJsonLd(jsonld, signal);
    return jsonld;
  }

  /**
   * Deletes the currently selected ontology.
   */
  async deleteOntology() {
    const { selected } = this.state;
    if (!selected) { return; }

    this.setState({ deleting: true, error: null });
    const appEvents = getAppEvents();
    try {
      await ontologyService.deleteOntology(selected);
      this.setState({
        deleting: false,
        selected: null,
        list: this.state.list.filter(o => o.id !== selected),
        rawJsonLd: null
      });
      this.graphLoader.emptyGraphElements();
      appEvents.publish({
        type: AppEvents.alertSuccess.name,
        payload: ['Ontology deleted', `ID: ${selected}`],
      });
      this.fetch(true);
    } catch (err) {
      this.setState({ deleting: false, error: 'Deletion Error: ' + String(err) });
      appEvents.publish({
        type: AppEvents.alertError.name,
        payload: [`Failed to delete ontology`, String(err)],
      });
    }
  }

  /**
   * Uploads a new TTL file and refreshes the ontology list.
   */
  async uploadTTL(id: string, file: File) {
    this.setState({ uploading: true, error: null });
    const appEvents = getAppEvents();
    try {
      await ontologyService.postOntology(id, file);
      this.setState({ uploading: false });
      appEvents.publish({
        type: AppEvents.alertSuccess.name,
        payload: ['Ontology uploaded successfully', `ID: ${id}`],
      });
      this.fetch(true);
    } catch (err) {
      this.setState({ uploading: false });
      console.log('Upload error:', err);
      appEvents.publish({
        type: AppEvents.alertError.name,
        payload: ['Failed to upload ontology', String(err)],
      });
    }
  }
}
