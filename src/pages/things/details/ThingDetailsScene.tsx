import { StateWrapper, thingService } from 'services/thingService';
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

  public handleBackToList = (): void => {
    window.history.back();
  }

  public setActiveTab = (tab: TabKey): void => {
    this.setState({ activeTab: tab } as TState);
  }
}
