import { SceneComponentProps } from "@grafana/scenes";
import React from "react";
import { MachineLearningScene } from "./MachineLearningScene";
import { useStyles2 } from "@grafana/ui";
import { getMLStyles } from "./machineLearning.styles";
import { TabElement } from "pages/TabManager";
import { MLTabKey } from "./MLTabs";
import { dummyThing } from "types/wot.types";
import { dummyState } from "services/thingService";

export const MachineLearningRenderer = ({model, tabs}: SceneComponentProps<MachineLearningScene> & {tabs: TabElement[]}) => {
    
    const styles = useStyles2(getMLStyles);
    const { selectedTab } = model.useState();
    
    return (<div className={styles.main}>
        <div className={styles.selectorWrapper}>{
            tabs.map((tab: TabElement) => 
                (<span 
                    className={`${styles.selectorKey} ${selectedTab === tab.tabId ? styles.selectorActiveKey : ''}`}
                    onClick={() => {model.changeTab(tab.tabId as MLTabKey)}}>
                    {tab.label}
                </span>))
        }</div>
        <div className={styles.mainViewWrapper}>
            {tabs.map((tab: TabElement) =>  selectedTab === tab.tabId && tab.condition(dummyThing) && tab.component(dummyThing, dummyState))}
        </div>
    </div>);
}