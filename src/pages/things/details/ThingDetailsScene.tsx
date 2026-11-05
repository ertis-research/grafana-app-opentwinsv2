import { StateWrapper, thingService } from 'services/thingService';
import { describeApiError } from 'services/baseClient';
import { applyGraphEdits, GraphEdit, withGraphEdit } from './tabs/overview/graphEdits';
import { WoTThing } from 'types/wot.types';
import { SceneComponentProps, SceneObjectBase, SceneObjectState } from '@grafana/scenes';
import { ThingDetailsSceneRenderer } from './ThingDetailsRenderer';
import { TabKey } from '../../../app-constants';
import { ThingTabsManager } from './ThingTabs';
import React from 'react';


export interface ThingDetailsSceneState extends SceneObjectState {
  thingId: string;
  thing: WoTThing | null;
  thingState: StateWrapper;
  isLoading: boolean;
  activeTab: TabKey;
  /** Changes made in the Overview graph and not saved yet (kept while switching tabs). */
  graphEdits: GraphEdit[];
  isSavingGraphEdits: boolean;
  graphEditsError?: string;
}


export class ThingDetailsScene<TState extends ThingDetailsSceneState = ThingDetailsSceneState> extends SceneObjectBase<TState> {
  static tabManager = new ThingTabsManager();
  static tabs = this.tabManager.getTabs();
  static Component = ({ model }: SceneComponentProps<ThingDetailsScene>) => 
    <ThingDetailsSceneRenderer model={model} tabs={this.tabs}/>;
  protected _abortController: AbortController | null = null;

  public constructor(thingId: string, childState: Partial<TState> = {}) {
    super({
      thingId,
      thing: null,
      thingState: {},
      isLoading: true,
      activeTab: 'overview',
      graphEdits: [] as GraphEdit[],
      isSavingGraphEdits: false,
      ...childState,
    } as TState);

    this.addActivationHandler(() => {
      this._fetchThingData();
      return () => {
        this._abortController?.abort();
      };
    });
  }

  public async _fetchThingData(): Promise<void> {
    this._abortController?.abort();
    this._abortController = new AbortController();

    this.setState({ isLoading: true } as TState);

    try {
      const [tdData, stateData] = await Promise.all([
        thingService.getThingById(this.state.thingId),
        thingService.getThingStateById(this.state.thingId).catch(() => ({})) // Fallback to empty object if state fails
      ]);

      if (!this.isActive) { return; } // Check if still active before updating state
      this.setState({ thing: tdData as WoTThing, thingState: stateData || {}, isLoading: false } as TState);

    } catch (err) {
      console.error("Error loading Thing details or state:", err);
      this.setState({ thing: null, isLoading: false } as TState);
    }
  };

  /** Thing Description as served by the matching service (connections override it). */
  protected fetchThingDescription(thingId: string): Promise<WoTThing> {
    return thingService.getThingById(thingId);
  }

  /**
   * Refreshes the Thing Description after an edit (links, subscriptions...) without the full-page
   * spinner, so the active tab stays as it is. Errors reach the caller, which already reports the edit.
   */
  public reloadThing = async (): Promise<void> => {
    const thing = await this.fetchThingDescription(this.state.thingId);
    if (this.isActive) {
      this.setState({ thing } as TState);
    }
  };

  public addGraphEdit = (edit: GraphEdit): void => {
    this.setState({ graphEdits: withGraphEdit(this.state.graphEdits, edit), graphEditsError: undefined } as TState);
  };

  public discardGraphEdits = (): void => {
    this.setState({ graphEdits: [] as GraphEdit[], graphEditsError: undefined } as TState);
  };

  /**
   * Saves the graph draft with a single PUT of the whole Thing Description: the only edit path that
   * also registers the subscriptions in the event router. The draft is kept if the save fails.
   */
  public saveGraphEdits = async (): Promise<void> => {
    const { thing, graphEdits } = this.state;
    if (!thing || graphEdits.length === 0) {
      return;
    }
    this.setState({ isSavingGraphEdits: true, graphEditsError: undefined } as TState);
    try {
      await thingService.updateThing(applyGraphEdits(thing, graphEdits));
    } catch (error) {
      this.setState({ isSavingGraphEdits: false, graphEditsError: describeApiError(error, 'Could not save the changes.') } as TState);
      return;
    }
    // Reloaded before dropping the draft, so the graph never shows the old description in between
    let reloadError: string | undefined;
    try {
      await this.reloadThing();
    } catch (error) {
      reloadError = describeApiError(error, 'The changes were saved, but the Thing could not be reloaded. Refresh the page to see them.');
    }
    this.setState({ graphEdits: [] as GraphEdit[], isSavingGraphEdits: false, graphEditsError: reloadError } as TState);
  };

  public handleBackToList = (): void => {
    window.history.back();
  }

  public setActiveTab = (tab: TabKey): void => {
    this.setState({ activeTab: tab } as TState);
  }
}
