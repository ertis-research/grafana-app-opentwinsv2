import { SceneObjectBase, SceneObjectState } from "@grafana/scenes";
import { AutomationFormRenderer } from "./AutomationFormRenderer";

export interface AutomationFormSceneState extends SceneObjectState{
    
}

export class AutomationFormScene extends SceneObjectBase<AutomationFormSceneState>{
    
    static Component = AutomationFormRenderer

    constructor(initialState: Partial<AutomationFormSceneState> = {}){
        super({...initialState})
    }
}