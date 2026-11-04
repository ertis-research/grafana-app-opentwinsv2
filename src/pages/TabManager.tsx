import { WoTThing } from "types/wot.types";
import React from "react";
import { TabKey } from "../app-constants";
import { StateWrapper } from "services/thingService";
import type { ThingDetailsScene } from "./things/details/ThingDetailsScene";

/** Renders a tab. `scene` is the details page, for tabs that edit the Thing (it is absent in forms). */
export type TabComponent = (thing: WoTThing, thingState: StateWrapper, extendedState?: any, scene?: ThingDetailsScene) => React.JSX.Element;

export class TabElement {
    public label: string | null;
    public tabId: TabKey;
    public component: TabComponent;
    public condition: (thing: WoTThing) => boolean;

    public constructor(
        lbl: string,
        id: TabKey, 
        cmp: TabComponent,
        cond: (thing: WoTThing) => boolean){
        this.label = lbl;
        this.tabId = id;
        this.component = cmp;
        this.condition = cond;
    }
}

export class TabManager{

    private labels: Record<TabKey, string>;
    private conditions: Record<TabKey, (thing: WoTThing) => boolean>;
    private components: Record<TabKey, TabComponent>

    public constructor(
        labels: Record<TabKey, string>, 
        conditions: Record<TabKey, (thing: WoTThing) => boolean>,
        components: Record<TabKey, TabComponent>){
        
        this.labels = labels;
        this.conditions = conditions;
        this.components = components;
    }

    public getTabs (TAB_KEYS: readonly TabKey[]): TabElement[] { return TAB_KEYS.map((tabId: TabKey) => {
        return new TabElement(this.labels[tabId], tabId, this.components[tabId], this.conditions[tabId])})
    }
}
