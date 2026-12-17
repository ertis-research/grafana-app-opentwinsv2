import { ConnectionDetailsSceneRenderer } from "./ConnectionDetailsRenderer";
import { ThingDetailsScene, ThingDetailsSceneState } from "pages/things/details/ThingDetailsScene";
import { ConnectionTabsManager } from "./ConnectionTabs";
import { SceneComponentProps } from "@grafana/scenes";
import React from "react";
import { connectionService } from "services/connectionService";
import { thingService } from "services/thingService";
import { ConfigMap, Log, Pod } from "types/k8s.types"
import { ROUTES } from "app-constants";
import { prefixRoute } from "utils/utils.routing";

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

    protected override fetchThingDescription(thingId: string) {
        return connectionService.getConnection(thingId);
    }

    protected override async removeEntity(thingId: string): Promise<void> {
        await connectionService.deleteConnection(thingId);
    }

    protected override listRoute(): string {
        return prefixRoute(ROUTES.Connections);
    }

    public override async _fetchThingData(): Promise<void> {
        this._abortController?.abort();
        this._abortController = new AbortController();

        this.setState({ isLoading: true });

        try{
            // The connection and its state are what the page shows; the Kubernetes data degrades to empty
            // states in the Connection tab when a call fails (e.g. the connection has no pod)
            const [tdResult, stateResult, podResult, configMapResult, logsResult] = await Promise.allSettled([
                connectionService.getConnection(this.state.thingId),
                thingService.getThingStateById(this.state.thingId),
                connectionService.getConnectionPod(this.state.thingId),
                connectionService.getConnectionConfigMap(this.state.thingId),
                connectionService.getConnectionLogs(this.state.thingId)
            ])

            if(!this.isActive) { return; }

            if (tdResult.status === 'rejected') { throw tdResult.reason; }
            if (stateResult.status === 'rejected') { throw stateResult.reason; }

            this.setState({
                isLoading: false,
                thing: tdResult.value,
                thingState: stateResult.value,
                pod: podResult.status === 'fulfilled' ? podResult.value : null,
                configMap: configMapResult.status === 'fulfilled' ? configMapResult.value : null,
                logs: logsResult.status === 'fulfilled' ? logsResult.value : []
            })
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

    /**
     * Silent refetch of the connection, its state and its Kubernetes data. Each piece settles on its own, so a
     * failing call (e.g. the pod is restarting) keeps the previous value instead of blanking the view.
     */
    protected override async refreshDetails(): Promise<void> {
        const { thingId } = this.state;
        const [tdResult, stateResult, podResult, configMapResult, logsResult] = await Promise.allSettled([
            connectionService.getConnection(thingId),
            thingService.getThingStateById(thingId),
            connectionService.getConnectionPod(thingId),
            connectionService.getConnectionConfigMap(thingId),
            connectionService.getConnectionLogs(thingId),
        ]);
        if (!this.isActive) { return; }

        this.setState({
            thing: tdResult.status === 'fulfilled' ? tdResult.value : this.state.thing,
            thingState: stateResult.status === 'fulfilled' ? stateResult.value : this.state.thingState,
            pod: podResult.status === 'fulfilled' ? podResult.value : this.state.pod,
            configMap: configMapResult.status === 'fulfilled' ? configMapResult.value : this.state.configMap,
            logs: logsResult.status === 'fulfilled' ? logsResult.value : this.state.logs,
        });

        // The connection itself is what the page shows; the rest degrades quietly
        if (tdResult.status === 'rejected') {
            throw tdResult.reason;
        }
    }
}
