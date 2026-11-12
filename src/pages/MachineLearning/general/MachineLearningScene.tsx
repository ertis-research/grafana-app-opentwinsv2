import { SceneComponentProps, SceneObjectBase, SceneObjectState } from "@grafana/scenes";
import { MachineLearningRenderer } from "./MachineLearningRenderer";
import React from "react";
import { ML_TAB_KEYS } from 'app-constants';
import { MLTabKey, MLTabsManager } from "./MLTabs";

export interface MachineLearningSceneState extends SceneObjectState {
    selectedTab: typeof ML_TAB_KEYS[number]
}

export class MachineLearningScene extends SceneObjectBase<MachineLearningSceneState>{
    static tabManager = new MLTabsManager();
    static tabs = this.tabManager.getTabs(); 
    static Component = ({model}: SceneComponentProps<MachineLearningScene>) => 
        <MachineLearningRenderer model={model} tabs={this.tabs}/>

    constructor(initialState: Partial<MachineLearningSceneState> = {}){
        super({selectedTab: ML_TAB_KEYS[0]})
    }


    changeTab = (tab: MLTabKey) => {
        // const { selectedTab } = this.useState();
        // if(tab != selectedTab){
            this.setState({selectedTab: tab});
        // }
    }
}