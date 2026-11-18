import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from 'app-constants';
import { connectionService } from "services/connectionService";
import { getAppEvents, locationService } from '@grafana/runtime';
import { AppEvents } from '@grafana/data';
import { ThingListScene } from "pages/things/list/ThingsListScene";
import { ConnectionsListSceneRenderer } from "./ConnectionsListRenderer";

export class ConnectionsListScene extends ThingListScene {

    public static override Component = ConnectionsListSceneRenderer;
    
    public constructor() {
        super()
    }

    public override fetchThings = (pageToFetch: number, searchQuery: string) => {
        const appEvents = getAppEvents();
        
        connectionService.getConnections({
            page: pageToFetch,
            pageSize: this.state.pageSize,
            search: searchQuery
        }).then((data) => {
            if(!this.isActive) { return; }
            this.setState({
                things: data.items,
                totalPages: data.totalPages || 1,
                totalCount: data.totalCount || 0
            });
        }).catch((error) => {
            if (error.name === 'AbortError' || error.name === 'CanceledError') {
                console.log('Request aborted');
                return;
            }
            console.error('Failed to fetch things:', error);
            appEvents.publish({
                type: AppEvents.alertError.name,
                payload: ['Fetch Error', 'Could not load Things.'],
            });
        });
    };

    //unutilize the show connections functionaility
    public override setShowConnectionInput = (input: boolean) => {};

    public override handleCreate = () => locationService.push(prefixRoute(`${ROUTES.Connections}/new`));
    public override handleView = (id: string) => locationService.push(prefixRoute(`${ROUTES.Connections}/${encodeURIComponent(id)}`));

    //TODO: Bulk actions unutilized
    public override toggleSelectAll= () => {};
    public override openBulkDeleteModal= () => {};

    public override confirmDelete= async () => {
        const { thingsToDelete, currentPage, activeSearch} = this.state;
        const appEvents = getAppEvents();

        if(thingsToDelete.length > 1){
            //TODO: mensaje de error?
            return;
        }

        try{
            await connectionService.deleteConnection(thingsToDelete[0])

            appEvents.publish({
                type: AppEvents.alertSuccess.name,
                payload: ['Success', `${thingsToDelete[0]} Connection deleted successfully.`],
            });

            this.setState({
                selectedThings: new Set(),
                isSelectionMode: false,
                isDeleteModalOpen: false,
            });

            this.fetchThings(currentPage, activeSearch);
        }catch (error) {
            console.error(error);
            appEvents.publish({
                type: AppEvents.alertError.name,
                payload: ['Delete Error', 'Failed to delete one or more Things.'],
            });
        }
    } ;

    //ignore selection mode, always redirect
    public override handleCardClick= (e: React.MouseEvent, id: string, index: number) => {
        this.handleView(id)
    }
}
