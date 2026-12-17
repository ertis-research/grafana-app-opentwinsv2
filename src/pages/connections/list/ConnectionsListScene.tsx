import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from 'app-constants';
import { connectionService } from "services/connectionService";
import { getAppEvents, locationService } from '@grafana/runtime';
import { AppEvents } from '@grafana/data';
import { ThingListScene } from "pages/things/list/ThingsListScene";
import { isNotFound } from "services/baseClient";
import { ConnectionsListSceneRenderer } from "./ConnectionsListRenderer";
import { CONNECTION_STATUS_UNKNOWN, toConnectionRunStatus } from "../connectionStatus";

const isAbortError = (error: any): boolean => error?.name === 'AbortError' || error?.name === 'CanceledError';

export class ConnectionsListScene extends ThingListScene {

    public static override Component = ConnectionsListSceneRenderer;
    
    private _connectionsAbortController: AbortController | null = null;
    private _statusAbortController: AbortController | null = null;

    public constructor() {
        super()
        this.addActivationHandler(() => () => {
            this._connectionsAbortController?.abort();
            this._statusAbortController?.abort();
        });
    }

    public override fetchThings = (pageToFetch: number, searchQuery: string) => {
        const appEvents = getAppEvents();

        // A newer page or search replaces this one: its list and its status lookups are abandoned
        this._connectionsAbortController?.abort();
        this._statusAbortController?.abort();
        const abortController = new AbortController();
        this._connectionsAbortController = abortController;

        connectionService.getConnections({
            page: pageToFetch,
            pageSize: this.state.pageSize,
            search: searchQuery
        }, abortController.signal).then((data) => {
            if(!this.isActive || abortController.signal.aborted) { return; }
            this.setState({
                things: data.items,
                totalPages: data.totalPages || 1,
                totalCount: data.totalCount || 0,
                connectionStatuses: Object.fromEntries(data.items.map((connection) => [connection.id, 'loading' as const]))
            });
            this.fetchConnectionStatuses(data.items.map((connection) => connection.id));
        }).catch((error) => {
            if (isAbortError(error)) {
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

    /**
     * The connections API does not return a status, only the pod does: ask for the pod of each visible card.
     * Each badge fills in as its answer arrives, and a failing pod only affects its own card.
     */
    private fetchConnectionStatuses = (connectionIds: string[]) => {
        const abortController = new AbortController();
        this._statusAbortController = abortController;

        connectionIds.forEach((connectionId) => {
            connectionService.getConnectionPod(connectionId, abortController.signal, false)
                .then((pod) => toConnectionRunStatus(pod))
                // A connection that has no pod yet answers 404: nothing is running for it
                .catch((error) => (isNotFound(error) ? toConnectionRunStatus(null) : CONNECTION_STATUS_UNKNOWN))
                .then((status) => {
                    // Skipped once a newer page, search or deactivation has aborted these lookups
                    if (!this.isActive || abortController.signal.aborted) { return; }
                    this.setState({ connectionStatuses: { ...this.state.connectionStatuses, [connectionId]: status } });
                });
        });
    };

    //unutilize the show connections functionaility
    public override setShowResourceThings = (input: boolean) => {};

    public override handleCreate = () => locationService.push(prefixRoute(`${ROUTES.Connections}/new`));
    public override handleView = (id: string) => locationService.push(prefixRoute(`${ROUTES.Connections}/${encodeURIComponent(id)}`));

    //TODO: Bulk actions unutilized
    public override toggleSelectAll= () => {};
    public override openBulkDeleteModal= () => {};

    public override confirmDelete= async () => {
        const { thingsToDelete, currentPage, activeSearch, isDeleting } = this.state;
        const appEvents = getAppEvents();

        if (isDeleting) { return; }
        if(thingsToDelete.length !== 1){
            //TODO: mensaje de error?
            return;
        }

        const connectionToDelete = thingsToDelete[0];
        this.setState({ isDeleting: true });

        try{
            await connectionService.deleteConnection(connectionToDelete.id)

            appEvents.publish({
                type: AppEvents.alertSuccess.name,
                payload: ['Success', `Connection "${connectionToDelete.title}" deleted successfully.`],
            });

            this.setState({
                selectedThings: new Set(),
                isSelectionMode: false,
                isDeleteModalOpen: false,
                thingsToDelete: [],
                isDeleting: false,
            });

            this.fetchThings(currentPage, activeSearch);
        }catch (error) {
            console.error(error);
            appEvents.publish({
                type: AppEvents.alertError.name,
                payload: ['Delete Error', `Failed to delete connection "${connectionToDelete.title}".`],
            });
            this.setState({ isDeleteModalOpen: false, thingsToDelete: [], isDeleting: false });
        }
    } ;

    //ignore selection mode, always redirect
    public override handleCardClick= (e: React.MouseEvent, id: string, index: number) => {
        this.handleView(id)
    }
}
