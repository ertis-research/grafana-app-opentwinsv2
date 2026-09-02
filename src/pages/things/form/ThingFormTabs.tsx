import { TextFormTab } from "./tabs/ThingDescriptionFormTab";
import React from "react";
import { TabElement, TabManager } from "pages/TabManager";
import { WoTThing } from "types/wot.types";
import { TabKey, THING_FORM_TAB_KEYS } from "app-constants";

export type ThingFormTabKey = TabKey & (typeof THING_FORM_TAB_KEYS[number])

export const ThingFormTabComponents: Record<ThingFormTabKey, (thing?: WoTThing, thingState?: Record<string, any>, extendedState?: any) => React.JSX.Element> = {
    thingDescription: (thing?: WoTThing, thingStates = {}, extendedState?: any) => <TextFormTab model={extendedState}/>
}

export const ThingFormTabConditions = THING_FORM_TAB_KEYS.reduce((acc: any, tabKey: TabKey) => {
  
  acc[tabKey] = () => true;
  
  return acc;
}, {} as Record<ThingFormTabKey, () => boolean>);

export const ThingFormTabLabels: Record<ThingFormTabKey, string> = {
    thingDescription: "Others"
}

export class ThingFormTabManager extends TabManager{
    public constructor(){ 
        super(ThingFormTabLabels, ThingFormTabConditions, ThingFormTabComponents)
    }

    public override getTabs = (): TabElement[] => super.getTabs(THING_FORM_TAB_KEYS)
}
