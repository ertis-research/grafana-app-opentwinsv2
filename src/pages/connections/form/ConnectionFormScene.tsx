import { SceneMode, ThingFormScene } from "pages/things/form/ThingFormScene";
import { ConnectionFormRenderer } from "./ConnectionFormRenderer";
import { connectionService } from "services/connectionService";
import { WoTThing } from "types/wot.types";

export class ConnectionFormScene extends ThingFormScene{
    public static override Component = ConnectionFormRenderer;

    public constructor(mode: SceneMode, thingId?: string){
        super(mode, thingId);
    }

    public override handleSaveClick = async () => {
        this.setState({ error: null });
        const { jsonString, mode } = this.state;

        try{
            const parsedThing = JSON.parse(jsonString) as WoTThing;
            if (!parsedThing.id || parsedThing.id.trim() === '') {
                this.setState({ error: 'Validation Error: The "id" property is required.' });
                return;
            }
            
            if (mode === 'create') {
                await connectionService.postConnection(parsedThing);
            } else if (mode === 'edit' && parsedThing.id) {
                //TODO: EDIT
            }
            this.handleBackToList();
        }catch(err){
            this.setState({error: 'Invalid JSON format or API error. Please check your syntax.'})
        }
    }
}