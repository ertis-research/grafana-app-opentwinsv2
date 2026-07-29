import { ConnectionDetailsSceneRenderer } from "./ConnectionDetailsRenderer";
import { ThingDetailsScene, ThingDetailsSceneState } from "pages/things/details/ThingDetailsScene";
import { ConnectionTabsManager } from "./ConnectionTabs";
import { SceneComponentProps } from "@grafana/scenes";
import React from "react";
import { connectionService } from "services/connectionService";
import { thingService } from "services/thingService";
import { ConfigMap, Log, Pod } from "types/k8s.types"

export interface ConnectionDetailsSceneState extends ThingDetailsSceneState{
    pod: Pod | null,
    logs: Log[],
    configMap: ConfigMap | null
};

export class ConnectionDetailsScene extends ThingDetailsScene<ConnectionDetailsSceneState> {
    static override tabManager = new ConnectionTabsManager();
    static override tabs = this.tabManager.getTabs();
    static override Component = ({ model }: SceneComponentProps<any>) => {
        const typedModel = model as ConnectionDetailsScene;
        return <ConnectionDetailsSceneRenderer model={typedModel} tabs={this.tabs}/>;
    }
    public constructor(thingId: string){
        super(thingId, {
            pod: null,
            logs: [],
            configMap: null
        });
    }

    public override async _fetchThingData(): Promise<void> {
        this._abortController?.abort();
        this._abortController = new AbortController();

        this.setState({ isLoading: true });

        try{
            const [td, tdState, podInfo, configMapInfo, podLogs] = await Promise.all([
                connectionService.getConnection(this.state.thingId),
                thingService.getThingStateById(this.state.thingId),
                connectionService.getConnectionPod(this.state.thingId),
                connectionService.getConnectionConfigMap(this.state.thingId),
                connectionService.getConnectionLogs(this.state.thingId)
            ])

            if(!this.isActive) { return; }

            this.setState({
                isLoading: false,
                thing: td,
                thingState: tdState,
                pod: podInfo,
                configMap: configMapInfo,
                logs: podLogs
            })

            console.log(this.state)
        }catch (err) {
            console.error("Error loading Thing details or state:", err);
            this.setState({ 
                thing: null, 
                pod: null,
                logs: [],
                configMap: null,
                isLoading: false 
            });
        }
    }
}
