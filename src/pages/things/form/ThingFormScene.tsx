import { thingService } from 'services/thingService';
import { WoTThing } from 'types/wot.types';
import { SceneObjectBase, SceneObjectState } from '@grafana/scenes';
import { ThingFormSceneRenderer } from './ThingFormRenderer';

export interface ThingFormSceneState extends SceneObjectState {
  mode: SceneMode;
  thingId?: string;
  jsonString: string;
  error: string | null;
  isLoading: boolean;
}

export enum SceneMode {
  Create = 'create',
  Edit = 'edit',
}

export class ThingFormScene extends SceneObjectBase<ThingFormSceneState> {
  public static Component = ThingFormSceneRenderer("Thing");

  public constructor(mode: SceneMode, thingId?: string) {
    super({
      mode: mode,
      thingId: thingId,
      jsonString: '',
      error: null,
      isLoading: mode === 'edit', // Si es edit, empieza cargando
    });

    // El addActivationHandler reemplaza al useEffect original
    this.addActivationHandler(() => {
      this.loadInitialData();
    });
  }

  private loadInitialData = () => {
    const { mode, thingId } = this.state;

    if (mode === 'edit' && thingId) {
      this.setState({ isLoading: true });

      thingService.getThingById(thingId)
        .then((data) => {
          if (!this.isActive) { return; } // Protección contra unmount
          if (data) {
            this.setState({ jsonString: JSON.stringify(data, null, 2) });
          }
        })
        .catch(() => {
          if (!this.isActive) { return; }
          this.setState({ error: 'Error loading Thing data.' });
        })
        .finally(() => {
          if (!this.isActive) { return; }
          this.setState({ isLoading: false });
        });
    } else {
      // Template para mode === 'create'
      const template = {
        id: "urn:dev:ops:new-thing",
        title: "New Thing",
        description: "",
        "@context": "https://www.w3.org/2019/wot/td/v1"
      };
      this.setState({
        jsonString: JSON.stringify(template, null, 2)
      });
    }
  };

  public handleBackToList = () => {
    window.history.back();
  };

  public setJsonString = (value: string) => {
    this.setState({ jsonString: value });
  };

  public handleSaveClick = async () => {
    this.setState({ error: null });
    const { jsonString, mode } = this.state;

    try {
      const parsedThing = JSON.parse(jsonString) as WoTThing;
      if (!parsedThing.id || parsedThing.id.trim() === '') {
        this.setState({ error: 'Validation Error: The "id" property is required.' });
        return;
      }
      
      if (mode === 'create') {
        await thingService.postThing(parsedThing);
      } else if (mode === 'edit' && parsedThing.id) {
        // Descomenta tu función put:
        // await thingService.putThing(parsedThing.id, parsedThing);
      }
      this.handleBackToList(); // Volver a la lista
    } catch (err) {
      this.setState({ error: 'Invalid JSON format or API error. Please check your syntax.' });
    }
  };
}
