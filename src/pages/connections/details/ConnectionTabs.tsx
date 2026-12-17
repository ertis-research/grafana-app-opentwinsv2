import { ThingTabComponents, ThingTabConditions, ThingTabLabels } from "pages/things/details/ThingTabs";
import { CONNECTION_TAB_KEYS } from "../../../app-constants";
import { WoTThing } from "types/wot.types";
import { ConnectionTab } from "./tabs/ConnectionTab";
import React from "react";
import { TabElement, TabManager } from "pages/TabManager";
// import { pod, log, configMap } from "types/k8s.types";

export type ConnectionTabKey = typeof CONNECTION_TAB_KEYS[number]

const ConnectionTabComponents: Record<ConnectionTabKey, (thing: WoTThing, thingState: Record<string, any>, extendedState?: any) => React.JSX.Element> = {
    ...ThingTabComponents,
    connection: (thing: WoTThing, thingState: Record<string, any> ={}, extendedState?: any) => 
        <ConnectionTab 
            thing={thing} 
            podInfo={extendedState?.pod} 
            podlogs={extendedState?.logs} 
            configMapInfo={extendedState?.configMap}
        />
}

const ConnectionTabConditions: Record<ConnectionTabKey, (thing: WoTThing) => boolean> = {
    ...ThingTabConditions,
    connection: (thing: WoTThing) => {
        const type = thing['@type'];
        return type !== undefined 
            && (Array.isArray(type) ? type.includes("Connection") : type === "Connection");
            //TODO: More conditions?
    }
} 

const ConnectionTabLabels: Record<ConnectionTabKey, string> = {
    ...ThingTabLabels,
    connection: "Connection"
}

export class ConnectionTabsManager extends TabManager{
    public constructor(){
        super(ConnectionTabLabels, ConnectionTabConditions, ConnectionTabComponents);
    }

    public override getTabs = (): TabElement[] => super.getTabs(CONNECTION_TAB_KEYS); 
}
