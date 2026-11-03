import { SceneComponentProps } from '@grafana/scenes';
import { getAppEvents, locationService } from '@grafana/runtime';
import { AppEvents } from '@grafana/data';
import { twinsService } from 'services/twinsService';
import pluginJson from 'plugin.json';
import { ListSplitScene, ListSplitSceneState, PaginatedList } from 'pages/listsplitview/ListSplitScene';

import React from 'react';
import { TwinsListRenderer } from './TwinsListRenderer';
import { GraphManager } from 'components/Graph/GraphManager';
import { GraphScene } from 'components/Graph/GraphScene';
import { ExportFormat } from 'components/ExportButton/ExportButton';

export interface TwinsListSceneState extends ListSplitSceneState {

}

export class TwinsListScene extends ListSplitScene {

  private readonly GraphView: GraphScene;

  static override Component = ({model}: SceneComponentProps<any>) => {
    const typedModel = model as TwinsListScene;
    return <TwinsListRenderer model={typedModel} entity={'twin'} graphScene={typedModel.GraphView}/>
  };

  private readonly GraphManager: GraphManager; 

  constructor(initialState: Partial<TwinsListSceneState>, routeBasePath?: string){
    super('twin', initialState, routeBasePath);
    this.GraphView = new GraphScene({});
    this.GraphManager = new GraphManager(this.GraphView, this as unknown as ListSplitScene);
    this.GraphView.setManager(this.GraphManager);
  }

  override fetchItems = async (params?: { page?: number; pageSize?: number; search?: string; }): Promise<PaginatedList> => {
    return await twinsService.getTwins(params);
  }

  override loadItem = async (id: string, signal: AbortSignal) => await this.loadTwin(id, signal);

  override deleteSelected = async () => await this.deleteTwin();

  exportTwin = (twinId: string, format: ExportFormat) => twinsService.exportTwin(twinId, format);

  /**
   * Deletes the currently selected twin.
   */
  async deleteTwin() {
    const { selected: selected } = this.state;
    if (!selected) { return; }

    this.setState({ deleting: true, error: null });
    const appEvents = getAppEvents();
    try {
      await twinsService.deleteTwin(selected);
      this.setState({
        deleting: false,
        selected: null,
        list: this.state.list.filter(o => o.id !== selected),
        rawJsonLd: null
      });
      this.GraphManager.emptyGraphElements();
      appEvents.publish({
        type: AppEvents.alertSuccess.name,
        payload: ['Twin deleted', `ID: ${selected}`],
      });
      this.fetch(true);
    } catch (err) {
      this.setState({ deleting: false, error: 'Deletion Error: ' + String(err) });
      appEvents.publish({
        type: AppEvents.alertError.name,
        payload: ['Failed to delete twin', String(err)],
      });
    }
  }

  /**
   * Loads a specific twin and parses it into a graph layout using the external parser.
   */
  async loadTwin(twinId: string, signal: AbortSignal) {
    this.GraphManager.emptyGraphElements();

    console.log('Loading twin with ID:', twinId);
    const jsonld: any = await twinsService.getTwinByIdJsonLd(twinId, signal);
    if (signal.aborted) { return; }
    console.log('Loaded twin JSON-LD:', jsonld);

    await this.GraphManager.initializeGraphElementsFromJsonLd(jsonld, signal);
    return jsonld;
  }

  navigateToNew (e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault(); // Prevent full page reload
    locationService.push(`/a/${pluginJson.id}/twins/new`);
  };
}
