import { thingService } from 'services/thingService';
import { WoTThing } from 'types/wot.types';
import { SceneObjectBase, SceneObjectState } from '@grafana/scenes';
import { ThingDetailsSceneRenderer } from './ThingDetailsRenderer';


interface ThingDetailsSceneState extends SceneObjectState {
  thingId: string;
  thing: WoTThing | null;
  thingState: Record<string, unknown>;
  isLoading: boolean;
  activeTab: TabKey;
}

type TabKey =
  | 'overview'
  | 'properties'
  | 'relations'
  | 'actions'
  | 'events'
  | 'subscribedEvents'
  | 'rules'
  | 'raw';

export class ThingDetailsScene extends SceneObjectBase<ThingDetailsSceneState> {
  static Component = ThingDetailsSceneRenderer;
  private _abortController: AbortController | null = null;

  public constructor(thingId: string) {
    super({
      thingId,
      thing: null,
      thingState: {},
      isLoading: true,
      activeTab: 'overview',
    });

    this.addActivationHandler(() => {
      this._fetchThingData();
      return () => {
        this._abortController?.abort();
      };
    });
  }

  private async _fetchThingData(): Promise<void> {
    this._abortController?.abort();
    this._abortController = new AbortController();

    this.setState({ isLoading: true });

    try {
      const [tdData, stateData] = await Promise.all([
        thingService.getThingById(this.state.thingId),
        thingService.getThingStateById(this.state.thingId).catch(() => ({})) // Fallback to empty object if state fails
      ]);

      if (!this.isActive) { return; } // Check if still active before updating state
      this.setState({ thing: tdData as WoTThing, thingState: stateData || {}, isLoading: false });

    } catch (err) {
      console.error("Error loading Thing details or state:", err);
      this.setState({ thing: null, isLoading: false });
    }
  };

  public handleBackToList = (): void => {
    window.history.back();
  }

  public setActiveTab = (tab: TabKey): void => {
    this.setState({ activeTab: tab });
  }
}
