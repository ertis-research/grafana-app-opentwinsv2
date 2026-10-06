import { SceneComponentProps, SceneObjectBase, SceneObjectState } from "@grafana/scenes";
import { ListSplitRenderer } from "./ListSplitRenderer";
import { JsonLdGraph } from "types/jsonLd.types";
import { getAppEvents } from "@grafana/runtime";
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
}


export class ListSplitScene extends SceneObjectBase<ListSplitSceneState> {
    // protected entityName:string;
    static Component = ({ model }: SceneComponentProps<any>) =>
        <ListSplitRenderer model={model} inputComponent={(<div>input</div>)} viewComponent={(<div>view</div>)} entityName={model.entityName}/>
    fetchItems = async (params?: {page?: number, pageSize?: number, search?: string}):Promise<PaginatedList> => {return {items: [],
        totalCount: 0,
        currentPage: 1,
        pageSize: 1,
        totalPages: 1,
    }}

    loadItem = async (id: string) => {};

    deleteSelected = async () => {};

    protected readonly entityName: string;
    
    constructor(name:string, initialState: Partial<ListSplitSceneState> = {}) {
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

        this.addActivationHandler(() => {
            this.fetch(true);
        })
    }

    async fetch(reset = false) {
        const { page, pageSize, searchQuery, list, loadingList, hasMore } = this.state;
        if (loadingList || (!hasMore && !reset)) { return; }

        const currentPage = reset ? 1 : page;
        this.setState({ loadingList: true, error: null });

        const appEvents = getAppEvents();

        try {
            const data = await this.fetchItems({
                page: currentPage,
                pageSize,
                search: searchQuery
            });

            const newItems = data.items || [];
            const isLastPage = newItems.length < pageSize;

            this.setState({
                list: reset ? newItems : [...list, ...newItems],
                page: currentPage +1,
                hasMore: !isLastPage,
                loadingList: false
            });
        }catch(err){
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

    async upload(id:string){
        //TODO: ?????????
    }

    async delete(){
        await this.deleteSelected();
    }

    async load(id:string){
        this.setState({
            loadingView: true,
            error: null,
            selected: id,
            rawJsonLd: null
        });

        try{
            const jsonLd: any = await this.loadItem(id);
            this.setState({
                loadingView: false,
                rawJsonLd: jsonLd
            })
        }catch(err){
            this.setState({ loadingView: false, error: String(err) });
        }
    }
}