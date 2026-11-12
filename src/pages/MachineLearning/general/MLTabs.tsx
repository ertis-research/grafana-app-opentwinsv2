import { ML_TAB_KEYS, TabKey } from "app-constants";
import { MachineLearningListRenderer } from "../list/MachineLearningListRenderer";
import { MachineLearningListScene } from "../list/MachineLearningListScene";
import React from "react";
import { AflowScene } from "pages/aflow/AflowScene";
import { AflowRenderer } from "pages/aflow/AflowRenderer";
import { TabElement, TabManager } from "pages/TabManager";
// import { AutomationFormRenderer } from "../form/AutomationFormRenderer";
// import { AutomationFormScene } from "../form/AutomationFormScene";

export type MLTabKey = TabKey & (typeof ML_TAB_KEYS[number]);

export const MLTabComponents: Record<MLTabKey, () => React.JSX.Element> = {
    machineLearning: () => <MachineLearningListRenderer model={new MachineLearningListScene({runs: [], models: [], operations: [], isOperationsOpen: false, isDeleteOpen: false, deploying: false, inferring: false})}/>,
    aflow: () => <AflowRenderer model={new AflowScene()}/>
    // aflow: () => <AutomationFormRenderer model={new AutomationFormScene()}/>
}

export const MLTabConditions = ML_TAB_KEYS.reduce((acc: any, tabKey: TabKey) => {
  
  acc[tabKey] = () => true;
  return acc;
}, {} as Record<MLTabKey, () => boolean>);

export const MLTabLabels: Record<MLTabKey, string> = {
    machineLearning: "Machine Learning",
    aflow: "Automations"
}

export class MLTabsManager extends TabManager{
    public constructor(){
        super(MLTabLabels, MLTabConditions, MLTabComponents);
    }

    public override getTabs = (): TabElement[] => super.getTabs(ML_TAB_KEYS);
}