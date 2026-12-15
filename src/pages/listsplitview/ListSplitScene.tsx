import { SceneComponentProps, SceneObjectBase, SceneObjectState } from "@grafana/scenes";
import { ListSplitRenderer } from "./ListSplitRenderer";
import { JsonLdGraph } from "types/jsonLd.types";
import { getAppEvents, locationService } from "@grafana/runtime";
import { AppEvents } from "@grafana/data";
import React from "react";

export interface ListItem {
    id: string;
}

export interface ListSplitSceneState extends SceneObjectState {
    list: ListItem[];
    page: number;
    pageSize: number;
    searchQuery: string;
    hasMore: boolean;
    loadingList: boolean;
    loadingView: boolean;
    showingView: boolean;
    selected: string | null;
    error: string | null;
    rawJsonLd: JsonLdGraph | null;
    uploading: boolean;
    deleting: boolean;
}

export interface PaginatedList {
    items: ListItem[];
    totalCount: number;
    currentPage: number;
    pageSize: number;
    totalPages: number;
    /** Whether another page exists, when the backend reports it; otherwise a short page is taken as the last one. */
    hasNext?: boolean;
}


export class ListSplitScene extends SceneObjectBase<ListSplitSceneState> {
    // protected entityName:string;
    static Component = ({ model }: SceneComponentProps<any>) =>
        <ListSplitRenderer model={model} inputComponent={(<div>input</div>)} viewComponent={(<div>view</div>)} entityName={model.entityName}/>
    fetchItems = async (params?: {page?: number, pageSize?: number, search?: string}): Promise<PaginatedList> => {return {items: [],
        totalCount: 0,
        currentPage: 1,
        pageSize: 1,
        totalPages: 1,
    }}

    /**
     * Loads the item view. Implementations must forward `signal` to their requests and
     * must not mutate shared state once it is aborted.
     */
    loadItem = async (id: string, signal: AbortSignal): Promise<any> => {};

    deleteSelected = async () => {};

    protected readonly entityName: string;

    /**
     * Base URL of the page (e.g. `/a/<plugin>/twins`). When set, the selected item is
     * reflected in the URL as `<routeBasePath>/<id>` and the URL drives which item is loaded.
     */
    readonly routeBasePath?: string;

    private loadAbortController: AbortController | null = null;
    private listRequestVersion = 0;

    constructor(name: string, initialState: Partial<ListSplitSceneState> = {}, routeBasePath?: string) {
        super({
            ...initialState,
            list: [],
            page: 1,
            pageSize: 20,
            searchQuery: '',
            hasMore: true,
            loadingList: false,
            loadingView: false,
            showingView: initialState.showingView ?? true,
            selected: null,
            error: null,
            rawJsonLd: null,
            uploading: false,
            deleting: false
        });

        this.entityName = name;
        this.routeBasePath = routeBasePath;

        this.addActivationHandler(() => {
            this.fetch(true);
            return () => this.cancelPendingLoad();
        })
    }

    async fetch(reset = false) {
        const { page, pageSize, searchQuery, loadingList, hasMore } = this.state;
        // A reset (import, new search) must never be dropped; only "load more" is skipped while busy or exhausted
        if (!reset && (loadingList || !hasMore)) { return; }

        // A newer request supersedes older ones, so a slow stale response cannot overwrite fresher state
        const requestVersion = ++this.listRequestVersion;
        const currentPage = reset ? 1 : page;
        this.setState({ loadingList: true, error: null });

        const appEvents = getAppEvents();

        try {
            const data = await this.fetchItems({
                page: currentPage,
                pageSize,
                search: searchQuery
            });

            if (requestVersion !== this.listRequestVersion) { return; }
            const newItems = data.items || [];
            // Prefer the backend's has-next: a full last page would otherwise trigger an extra request
            const isLastPage = data.hasNext !== undefined ? !data.hasNext : newItems.length < pageSize;

            this.setState({
                list: reset ? newItems : [...this.state.list, ...newItems],
                page: currentPage +1,
                hasMore: !isLastPage,
                loadingList: false
            });
        }catch(err){
            if (requestVersion !== this.listRequestVersion) { return; }
            this.setState({ loadingList: false, error: String(err) });
            appEvents.publish({
            type: AppEvents.alertError.name,
            payload: [`Error loading ${this.entityName} list`, String(err)],
            });
        }
    }

    setSearchQuery = (query: string) => {
        this.setState({ searchQuery: query });
        this.fetch(true);
    }

    async upload(id: string){
        //TODO: ?????????
    }

    async delete(){
        await this.deleteSelected();
        if (this.routeBasePath && !this.state.selected) {
            // In place of the deleted entity's URL, so going back does not lead to a page that no longer exists
            locationService.replace(this.routeBasePath);
        }
    }

    /**
     * Handles a click on a list item. Routed scenes only change the URL;
     * the actual load is triggered by `syncSelectionWithRoute`.
     */
    select(id: string) {
        if (this.routeBasePath) {
            locationService.push(`${this.routeBasePath}/${encodeURIComponent(id)}`);
        } else {
            this.load(id);
        }
    }

    /**
     * Aligns the selection with the item id found in the current route.
     */
    syncSelectionWithRoute(routeItemId: string | undefined) {
        if (!this.routeBasePath) { return; }

        if (!routeItemId) {
            this.cancelPendingLoad();
            this.setState({ selected: null, rawJsonLd: null, loadingView: false, error: null });
            return;
        }

        if (routeItemId !== this.state.selected) {
            this.load(routeItemId);
        }
    }

    async load(id: string){
        // Only the latest selection may update the view; abort any previous load still in flight
        this.loadAbortController?.abort();
        const abortController = new AbortController();
        this.loadAbortController = abortController;

        this.setState({
            loadingView: true,
            error: null,
            selected: id,
            rawJsonLd: null
        });

        try{
            const jsonLd: any = await this.loadItem(id, abortController.signal);
            if (abortController.signal.aborted) { return; }
            this.setState({
                loadingView: false,
                rawJsonLd: jsonLd
            })
        }catch(err){
            if (abortController.signal.aborted) { return; }
            this.setState({ loadingView: false, error: String(err) });
        }
    }

    private cancelPendingLoad() {
        if (!this.loadAbortController) { return; }
        this.loadAbortController.abort();
        this.loadAbortController = null;
        // Clear a half-loaded selection so returning to the same URL triggers a fresh load
        if (this.state.loadingView) {
            this.setState({ loadingView: false, selected: null });
        }
    }
}
