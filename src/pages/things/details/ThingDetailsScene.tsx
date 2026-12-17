import { StateWrapper, thingService } from 'services/thingService';
import { describeApiError } from 'services/baseClient';
import { applyGraphEdits, GraphEdit, withGraphEdit } from './tabs/overview/graphEdits';
import { WoTThing } from 'types/wot.types';
import { rangeUtil } from '@grafana/data';
import { SceneComponentProps, SceneObjectBase, SceneObjectState, SceneObjectUrlSyncConfig, SceneObjectUrlValues } from '@grafana/scenes';
import { locationService } from '@grafana/runtime';
import { ThingDetailsSceneRenderer, ThingDeleteAction, DetailsReloadAction } from './ThingDetailsRenderer';
import { ROUTES, TabKey } from '../../../app-constants';
import { prefixRoute } from 'utils/utils.routing';
import { navigateBack } from 'utils/utils.navigation';
import { isPipelineThing } from 'pages/machineLearning/pipelines/pipelineThing';
import { deleteThingOrPipeline } from 'pages/things/list/deleteThings';
import { ThingTabsManager } from './ThingTabs';
import React from 'react';


/** Tab shown when the URL does not ask for another one. */
const DEFAULT_TAB: TabKey = 'overview';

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
  isDeleting?: boolean;
  deleteError?: string;
  /** How often the details reload by themselves, as a Grafana interval such as '10s'. '' means off. */
  autoRefreshInterval: string;
  /** True while a reload (manual or automatic) is in flight. */
  isRefreshing: boolean;
  /** Why the last manual reload failed; automatic reloads stay silent since the next tick tries again. */
  refreshError?: string;
}


export class ThingDetailsScene<TState extends ThingDetailsSceneState = ThingDetailsSceneState> extends SceneObjectBase<TState> {
  static tabManager = new ThingTabsManager();
  static tabs = this.tabManager.getTabs();
  static Component = ({ model }: SceneComponentProps<ThingDetailsScene>) => 
    <ThingDetailsSceneRenderer model={model} tabs={this.tabs} headerActions={<><DetailsReloadAction model={model} entityLabel="thing"/><ThingDeleteAction model={model} entityLabel="thing"/></>}/>;
  protected _abortController: AbortController | null = null;
  /** Keeps the active tab in the URL (`?tab=`) so reloads and shared links open the same tab. */
  protected _urlSync = new SceneObjectUrlSyncConfig(this, { keys: ['tab'] });

  public constructor(thingId: string, childState: Partial<TState> = {}) {
    super({
      thingId,
      thing: null,
      thingState: {},
      isLoading: true,
      activeTab: DEFAULT_TAB,
      graphEdits: [] as GraphEdit[],
      isSavingGraphEdits: false,
      autoRefreshInterval: '10s',
      isRefreshing: false,
      ...childState,
    } as TState);

    this.addActivationHandler(() => {
      this._fetchThingData();
      let stopTimer = this.startAutoRefresh();
      const subscription = this.subscribeToState((next, previous) => {
        if (next.autoRefreshInterval !== previous.autoRefreshInterval) {
          stopTimer();
          stopTimer = this.startAutoRefresh();
        }
      });
      return () => {
        subscription.unsubscribe();
        stopTimer();
        this._abortController?.abort();
      };
    });
  }

  /** Sets how often the details reload by themselves ('' turns it off). */
  public setAutoRefreshInterval = (interval: string): void => {
    this.setState({ autoRefreshInterval: interval } as Partial<TState> as TState);
  };

  /** Starts the timer for the current interval and returns the function that stops it. */
  private startAutoRefresh(): () => void {
    const { autoRefreshInterval } = this.state;
    if (!autoRefreshInterval) {
      return () => {};
    }
    const timer = setInterval(() => {
      // Overlapping reloads would pile up on a slow server; a pending save reloads by itself when it ends
      if (this.state.isLoading || this.state.isRefreshing || this.state.isSavingGraphEdits || !this.canAutoRefresh()) {
        return;
      }
      void this.runRefresh(false);
    }, rangeUtil.intervalToMs(autoRefreshInterval));
    return () => clearInterval(timer);
  }

  /** Lets a subclass hold the automatic reloads back (e.g. while one of its own actions is running). */
  protected canAutoRefresh(): boolean {
    return true;
  }

  /**
   * Silent refetch of what the details show: no full-page spinner and the active tab stays as it is.
   * Subclasses override it to refetch their own data. It must reject when the main data cannot be read.
   */
  protected async refreshDetails(): Promise<void> {
    const { thingId } = this.state;
    const [thing, thingState] = await Promise.all([
      this.fetchThingDescription(thingId),
      thingService.getThingStateById(thingId).catch(() => this.state.thingState), // keep the last state if only it fails
    ]);
    if (this.isActive) {
      this.setState({ thing, thingState: thingState || {} } as Partial<TState> as TState);
    }
  }

  private async runRefresh(reportError: boolean): Promise<void> {
    this.setState({ isRefreshing: true, ...(reportError ? { refreshError: undefined } : {}) } as Partial<TState> as TState);
    let refreshError: string | undefined;
    try {
      await this.refreshDetails();
    } catch (error) {
      if (reportError) {
        refreshError = describeApiError(error, 'Could not reload the details.');
      }
    }
    if (this.isActive) {
      this.setState({ isRefreshing: false, ...(reportError ? { refreshError } : {}) } as Partial<TState> as TState);
    }
  }

  /** The Reload button: refetches the details and reports a failure under the header, keeping the current view. */
  public reloadDetails = (): Promise<void> => this.runRefresh(true);

  public clearRefreshError = (): void => {
    this.setState({ refreshError: undefined } as Partial<TState> as TState);
  };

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

  /** Removes this entity from its service; connections override it, as they live in another API. */
  protected removeEntity(thingId: string): Promise<void> {
    const { thing } = this.state;
    return deleteThingOrPipeline(thingId, thing !== null && isPipelineThing(thing));
  }

  /** List of this kind of entity: where the back button leads and where the user lands once the entity is gone. */
  protected listRoute(): string {
    return prefixRoute(ROUTES.Things);
  }

  /** Deletes the entity and goes back to its list; on failure the page stays so the user can retry. */
  public deleteThing = async (): Promise<void> => {
    this.setState({ isDeleting: true, deleteError: undefined } as Partial<TState> as TState);
    try {
      await this.removeEntity(this.state.thingId);
    } catch (error) {
      if (this.isActive) {
        this.setState({ isDeleting: false, deleteError: describeApiError(error, 'Could not delete it.') } as Partial<TState> as TState);
      }
      return;
    }
    // In place of the deleted entity's page, so going back does not lead to a page that no longer exists
    locationService.replace(this.listRoute());
  };

  public clearDeleteError = (): void => {
    this.setState({ deleteError: undefined } as Partial<TState> as TState);
  };

  /** Back to the previous page of the plugin, or to the list when the page was opened from a link, a reload or a new tab. */
  public handleBackToList = (): void => {
    navigateBack(this.listRoute());
  };

  public setActiveTab = (tab: TabKey): void => {
    this.setState({ activeTab: tab } as TState);
  }

  /** The default tab is left out of the URL so a plain details link stays clean. */
  public getUrlState(): SceneObjectUrlValues {
    const { activeTab } = this.state;
    return { tab: activeTab === DEFAULT_TAB ? undefined : String(activeTab) };
  }

  /**
   * Restores the tab from `?tab=`. It is validated against the tabs of the concrete class (Connections
   * and Pipelines override the static `tabs`), so a stale or invented value falls back to the overview.
   */
  public updateFromUrl(values: SceneObjectUrlValues): void {
    const requested = typeof values.tab === 'string' ? values.tab : undefined;
    const knownTabs = (this.constructor as typeof ThingDetailsScene).tabs;
    const tab: TabKey = requested !== undefined && knownTabs.some((tabElement) => String(tabElement.tabId) === requested)
      ? requested
      : DEFAULT_TAB;
    if (tab !== this.state.activeTab) {
      this.setState({ activeTab: tab } as TState);
    }
  }
}
