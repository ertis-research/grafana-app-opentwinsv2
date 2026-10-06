import { TabKey, THING_TAB_KEYS } from "../../../app-constants";
import { WoTThing } from "types/wot.types";
import { ActionsTab } from "./tabs/ActionsTab";
import { EventsTab } from "./tabs/EventsTab";
import { OverviewTab } from "./tabs/OverviewTab";
import { PropertiesTab } from "./tabs/PropertiesTab";
import { RawJsonTab } from "./tabs/RawJsonTab";
import { RelationsTab } from "./tabs/RelationsTab";
import { RulesTab } from "./tabs/RulesTab";
import { SubscribedEventsTab } from "./tabs/SubscribedEventsTab";
import React from "react";
import { TabElement, TabManager } from "pages/TabManager";
import { StateWrapper } from "services/thingService";

export type ThingTabKey = TabKey & (typeof THING_TAB_KEYS[number])

export const ThingTabComponents: Record<ThingTabKey, (thing: WoTThing, thingState: StateWrapper, extendedState?: any) => React.JSX.Element> = {
    overview: (thing: WoTThing, thingStates = {meta:{isUpdating: false, lastUpdate: ""}, data:{}}, extendedState?: any) => <OverviewTab thing={thing} thingState={thingStates} />,
    properties: (thing: WoTThing, thingStates = {meta:{isUpdating: false, lastUpdate: ""}, data:{}}, extendedState?: any) => <PropertiesTab thing={thing} thingState={thingStates} />,
    relations: (thing: WoTThing, thingStates = {meta:{isUpdating: false, lastUpdate: ""}, data:{}}, extendedState?: any) => <RelationsTab thing={thing} />,
    actions: (thing: WoTThing, thingStates = {meta:{isUpdating: false, lastUpdate: ""}, data:{}}, extendedState?: any) => <ActionsTab thing={thing} />,
    events: (thing: WoTThing, thingStates = {meta:{isUpdating: false, lastUpdate: ""}, data:{}}, extendedState?: any) => <EventsTab thing={thing} />,
    subscribedEvents: (thing: WoTThing, thingStates = {meta:{isUpdating: false, lastUpdate: ""}, data:{}}, extendedState?: any) => <SubscribedEventsTab thing={thing} />,
    rules: (thing: WoTThing, thingStates = {meta:{isUpdating: false, lastUpdate: ""}, data:{}}, extendedState?: any) => <RulesTab thing={thing} />,
    raw: (thing: WoTThing, thingStates = {meta:{isUpdating: false, lastUpdate: ""}, data:{}}, extendedState?: any) => <RawJsonTab thing={thing} />
};

export const ThingTabConditions: Record<ThingTabKey, (thing: WoTThing) => boolean> = {
    overview:  (thing: WoTThing) => true,
    properties: (thing: WoTThing) => !!(thing.properties && Object.keys(thing.properties).length > 0),
    relations: (thing: WoTThing) => !!(thing.links && thing.links.length > 0),
    actions: (thing: WoTThing) => !!(thing.actions && Object.keys(thing.actions).length > 0),
    events: (thing: WoTThing) => !!(thing.events && Object.keys(thing.events).length > 0),
    subscribedEvents: (thing: WoTThing) => !!(thing['otv2:subscribedEvents'] && thing['otv2:subscribedEvents'].length > 0),
    rules: (thing: WoTThing) => !!(thing['otv2:rules'] && Object.keys(thing['otv2:rules']).length > 0),
    raw: (thing: WoTThing) => true  
}

export const ThingTabLabels: Record<ThingTabKey, string> = {
    overview: "Overview",
    properties: "Properties",
    relations: "Relations (Links)",
    actions: "Actions",
    events: "Events",
    subscribedEvents: "Subscribed events",
    rules: "Rules & Logic",
    raw: "Raw JSON"
}

export class ThingTabsManager extends TabManager{
    public constructor(){
        super(ThingTabLabels, ThingTabConditions, ThingTabComponents);
    }

    public override getTabs = (): TabElement[] => super.getTabs(THING_TAB_KEYS);

}
