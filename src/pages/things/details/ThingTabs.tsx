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
import { TabComponent, TabElement, TabManager } from "pages/TabManager";
import { StateWrapper } from "services/thingService";

export type ThingTabKey = TabKey & (typeof THING_TAB_KEYS[number])

const EMPTY_STATE: StateWrapper = { meta: { isUpdating: false, lastUpdate: "" }, data: {} };

export const ThingTabComponents: Record<ThingTabKey, TabComponent> = {
    overview: (thing, thingState = EMPTY_STATE, extendedState, scene) => <OverviewTab thing={thing} thingState={thingState} scene={scene} />,
    properties: (thing, thingState = EMPTY_STATE) => <PropertiesTab thing={thing} thingState={thingState} />,
    relations: (thing, thingState, extendedState, scene) => <RelationsTab thing={thing} scene={scene} />,
    actions: (thing) => <ActionsTab thing={thing} />,
    events: (thing) => <EventsTab thing={thing} />,
    subscribedEvents: (thing, thingState, extendedState, scene) => <SubscribedEventsTab thing={thing} scene={scene} />,
    rules: (thing, thingState, extendedState, scene) => <RulesTab thing={thing} scene={scene} />,
    raw: (thing) => <RawJsonTab thing={thing} />
};

// Every tab is shown even when the Thing has nothing of that kind yet: each one explains it is empty
// and, where the services allow it, lets the user add the first element
export const ThingTabConditions: Record<ThingTabKey, (thing: WoTThing) => boolean> = {
    overview: () => true,
    properties: () => true,
    relations: () => true,
    actions: () => true,
    events: () => true,
    subscribedEvents: () => true,
    rules: () => true,
    raw: () => true
}

export const ThingTabLabels: Record<ThingTabKey, string> = {
    overview: "Overview",
    properties: "Properties",
    relations: "Relations",
    actions: "Actions",
    events: "Emitted events",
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
