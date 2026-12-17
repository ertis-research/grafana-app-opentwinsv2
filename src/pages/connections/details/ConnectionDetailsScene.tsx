import { ConnectionDetailsSceneRenderer } from "./ConnectionDetailsRenderer";
import { ThingDetailsScene, ThingDetailsSceneState } from "pages/things/details/ThingDetailsScene";
import { ConnectionTabsManager } from "./ConnectionTabs";
import { SceneComponentProps } from "@grafana/scenes";
import React from "react";
import { connectionService } from "services/connectionService";
import { thingService } from "services/thingService";
import { ConfigMap, Log, Pod } from "types/k8s.types"
import { getAppEvents } from "@grafana/runtime";
import { ROUTES } from "app-constants";
import { prefixRoute } from "utils/utils.routing";
import { BusEventWithPayload } from "@grafana/data";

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

    public static reloadPodInfo = async () => {
        await new Promise<void>((resolve) => {
            // Fire the event and pass 'resolve' as the callback
            getAppEvents().publish(new ReloadEvent({
                onComplete: resolve 
            }));
        });
    }

    public activate() {
        super.activate();
        
        // The instance listens for a global event when it mounts
        const appEvents = getAppEvents();
        const sub = appEvents.subscribe(ReloadEvent, async (event) => {
            const {thingId} = this.state;
            
            const [podInfo, podLogs] = await Promise.all([
                connectionService.getConnectionPod(thingId),
                connectionService.getConnectionLogs(thingId)
            ])
            this.setState({ pod: podInfo, logs: podLogs });

            if (event.payload.onComplete) {
                event.payload.onComplete(); 
    }
        });

        return () => sub.unsubscribe();
    }
}

export type ReloadPayload = {
    onComplete?: () => void
}

export class ReloadEvent extends BusEventWithPayload<ReloadPayload> {
    public static type = 'UPDATE_FORM_EVENT';
}
