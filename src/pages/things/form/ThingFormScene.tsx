import { thingService } from 'services/thingService';
import { WoTThing } from 'types/wot.types';
import { SceneObjectBase, SceneObjectState } from '@grafana/scenes';
import { ThingFormSceneRenderer } from './ThingFormRenderer';
import { ThingFormTabManager } from './ThingFormTabs';

export interface ThingFormSceneState extends SceneObjectState {
  mode: SceneMode;
  thingId?: string;
  jsonString: string;
  jsonForm: Record<string, any>;
  error: string | null;
  isLoading: boolean;
}

export enum SceneMode {
  Create = 'create',
  Edit = 'edit',
}

export const tdTemplate = {
  id: "urn:dev:ops:new-thing",
  title: "New Thing",
  description: "",
  "@context": "https://www.w3.org/2019/wot/td/v1"
};

export class ThingFormScene extends SceneObjectBase<ThingFormSceneState> {
  static tabManager = new ThingFormTabManager();
  static tabs = this.tabManager.getTabs();
  static service: any = thingService;
  public static Component = ThingFormSceneRenderer("Thing", ThingFormScene.tabs);

  public constructor(mode: SceneMode, thingId?: string) {
    super({
      mode: mode,
      thingId: thingId,
      jsonString: '',
      jsonForm: {},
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
      this.setState({
        jsonString: JSON.stringify(tdTemplate, null, 2)
      });
    }
  };

  public handleBackToList = () => {
    window.history.back();
  };

  public setJsonString = (value: string) => {
    this.setState({ jsonString: value });
  };

  private getStringType = (value: any): string => {
    if(value === undefined || value === null)
      return "";
    else if(Array.isArray(value))
      return "array"
    else 
      return (typeof value);
  }

  private turnFormIntoWOTThing = () => {
      const {jsonForm} = this.state;
      console.log(JSON.stringify(jsonForm))
      console.log("a")
      const nonPropsFields = ["id", "title", "description"]
      const initialtd: Record<string, any> = {
        "id": jsonForm["id"],
        "title": jsonForm["title"],
        "description": jsonForm["description"],
        "@context": "https://www.w3.org/2022/wot/td/v1.1"
      }
      console.log("b")
      const td = Object.fromEntries(Object.entries(initialtd).filter(([key, value]) => value))
      
      if(!(td["id"] || td["title"]))
        throw new Error('The identifier or the title of the Thing are missing from form data')
      console.log("todo bien")
      const entries = Object.entries(jsonForm);
      const thing = td as WoTThing;

      if(entries.length>0){
        thing.properties = Object.fromEntries(entries.filter(([key, _]) => !nonPropsFields.includes(key)).map(([key, value]) => [
          key, 
          { 
            "type": this.getStringType(value),
            "const": value,
            "readonly": true
          }
        ]));
      }

      return thing;
  }

  public completeFormState = (formFields: Record<string, any>) => {
    const newFormState = {...this.state.jsonForm};
    Object.entries(formFields).forEach(([key, value]) => {
      newFormState[key] = value;
    });

    this.setState({jsonForm: newFormState})
  }

  public restartFormState = (formFields: Record<string, any>) =>{
    this.setState({jsonForm: formFields})
  }

  public submitThing = async (thing: WoTThing) => {
    const { mode } = this.state;
    if (mode === 'create') {
      console.log(JSON.stringify(thing)) 
      await ThingFormScene.service.postThing(thing);
    } else if (mode === 'edit' && thing.id) {
      // Descomenta tu función put:
      // await ThingFormScene.service.putThing(parsedThing.id, parsedThing);
    }
  }

  public handleSaveClick = async (fromText: boolean = true) => {
    this.setState({ error: null });
    const { jsonString } = this.state;

    try {
      const parsedThing = fromText ? JSON.parse(jsonString) as WoTThing : this.turnFormIntoWOTThing();
      if (!parsedThing.id || parsedThing.id.trim() === '') {
        this.setState({ error: 'Validation Error: The "id" property is required.' });
        return;
      }
      
      await this.submitThing(parsedThing);
      this.handleBackToList(); // Volver a la lista

    } catch (err) {
      this.setState({ error: `Invalid JSON format or API error. Please check your syntax: ${String(err)}` });
    }
  };
}
