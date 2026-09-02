import { CONNECTION_FORM_TAB_KEYS, TabKey } from "app-constants";
import { WoTThing } from "types/wot.types";
import { KafkaFormTab } from "./tabs/KafkaFormTab";
import React from "react";
import { ThingFormTabComponents, ThingFormTabLabels } from "pages/things/form/ThingFormTabs";
import { MQTTFormTab } from "./tabs/MQTTFormTab";
import { TabElement, TabManager } from "pages/TabManager";

export type ConnectionFormTabKey = TabKey & (typeof CONNECTION_FORM_TAB_KEYS[number]);

export const ConnectionFormComponents: Record<ConnectionFormTabKey, (thing?: WoTThing, thingState?: Record<string, any>, extendedState?: any) => React.JSX.Element> = {
    ...ThingFormTabComponents,
    kafka: (thing?: WoTThing, thingState: Record<string, any> = {}, extendedState?: any) => <KafkaFormTab model={extendedState}/>,
    mqtt: (thing?: WoTThing, thingState: Record<string, any> = {}, extendedState?: any) => <MQTTFormTab model={extendedState}/>
}

export const ConnectionFormTabConditions = CONNECTION_FORM_TAB_KEYS.reduce((acc: any, tabKey: TabKey) => {
    acc[tabKey] = () => true;

    return acc;
}, {} as Record<ConnectionFormTabKey, () => boolean>);

export const ConnectionFormTabLabels: Record<ConnectionFormTabKey, string> = {
    ...ThingFormTabLabels,
    kafka: "Kafka",
    mqtt: "MQTT"
}

export class ConnectionFormTabManager extends TabManager{
    public constructor() {
        super(ConnectionFormTabLabels, ConnectionFormTabConditions, ConnectionFormComponents);
    }

    public override getTabs = (): TabElement[] => super.getTabs(CONNECTION_FORM_TAB_KEYS);
}
