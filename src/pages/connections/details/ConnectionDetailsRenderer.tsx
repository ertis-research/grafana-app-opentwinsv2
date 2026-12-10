import { SceneComponentProps } from "@grafana/scenes"
import React from "react";
import { ThingDeleteAction, ThingDetailsSceneRenderer } from "pages/things/details/ThingDetailsRenderer";
import { TabElement } from "pages/TabManager";
import { ThingDetailsScene } from "pages/things/details/ThingDetailsScene";

export const ConnectionDetailsSceneRenderer = ({ model, tabs }: SceneComponentProps<any> & {tabs: TabElement[]}) => {
    const typedModel = model as ThingDetailsScene;
    return <ThingDetailsSceneRenderer model={typedModel} tabs={tabs} headerActions={<ThingDeleteAction model={typedModel} entityLabel="connection" />}/>
}
