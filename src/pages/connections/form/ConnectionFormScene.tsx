import { SceneMode, ThingFormScene } from "pages/things/form/ThingFormScene";
import { ConnectionFormTabManager } from "./ConnectionFormTabs";
import { ConnectionFormRenderer } from "./ConnectionFormRenderer";
import { connectionService } from "services/connectionService";
import { WoTThing } from "types/wot.types";

export class ConnectionFormScene extends ThingFormScene{
    public static override tabManager = new ConnectionFormTabManager();
    public static override tabs = this.tabManager.getTabs();
    public static override Component = ConnectionFormRenderer(this.tabs);
    public static override service = connectionService;
    
    public constructor(mode: SceneMode, thingId?: string){
        super(mode, thingId);
    }

    public override submitThing = async (thing: WoTThing) => {
        const { mode } = this.state;
        if (mode === 'create') {
            console.log(JSON.stringify(thing)) 
            await ConnectionFormScene.service.postConnection(thing);
        } else if (mode === 'edit' && thing.id) {
            // Descomenta tu función put:
            // await ConnectionFormScene.service.putConnection(thing.id, thing);
        }
    }
}
