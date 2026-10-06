import { SceneComponentProps } from "@grafana/scenes";
import { SPARQLRenderer } from "./SPARQLRenderer";
import { ListSplitScene, ListSplitSceneState } from "pages/listsplitview/ListSplitScene";
import React from "react";
import { twinsService } from "services/twinsService";
import { ontologyService } from "services/ontologyService";

export interface SPARQLSceneState extends ListSplitSceneState{
    loadingQuery: boolean;
    isClearModalOpen: boolean;
    // showQueryResult: boolean;
    queryResult: Array<Record<string, string>> | undefined;
    showQueryMessage: boolean;
    selectedStructure?: typeof queryEntities[number] | undefined;
}

export class SPARQLScene extends ListSplitScene{
    static Component = ({model}: SceneComponentProps<any>) => {
        const typedModel = model as SPARQLScene;
        return <SPARQLRenderer model={typedModel}/>
    };

    constructor(initialState: Partial<SPARQLSceneState>){
        super('', initialState);
    }

    public updateEntity = async (entity: typeof queryEntities[number]) => {
        const typedModel = this as SPARQLScene;
        typedModel.setState({ selectedStructure: entity, list: [], isClearModalOpen: false } as unknown as SPARQLSceneState);
           await this.fetch(true);
    }

    public runQuery = async (query: string) => {
        const typedModel = this as SPARQLScene;
        typedModel.setState({showingView: true, loadingView: true})
        const typedState = this.state as SPARQLSceneState;
        try{
            const result = typedState.selectedStructure === 
                'twin' ? (await twinsService.postQueryTwin(typedState.selected!, query) ?? []) : typedState.selectedStructure === 
                'ontology' ?  (await ontologyService.postQueryOntology(typedState.selected!, query) ?? []) 
                : []
            typedModel.setState({loadingView: false, queryResult: result} as unknown as SPARQLSceneState)
        }catch(err: any){
            typedModel.setState({loadingView: false, error: String(err)} as unknown as SPARQLSceneState)
        }
        
        //TODO: ERROR MESSAGE
        
    }

    override fetchItems = async (params?: { page?: number; pageSize?: number; search?: string; }) => {
        const typedState = this.state as SPARQLSceneState;
        switch(typedState.selectedStructure){
            case 'twin':
                return await twinsService.getTwins(params);
            case 'ontology':
                return await ontologyService.getOntologies(params);
            default: return []; 
        };
    }

    public openClearModal = () => {
        const typedModel = this as SPARQLScene;
        typedModel.setState({isClearModalOpen: true} as unknown as SPARQLSceneState)
    }

    public closeClearModal = () => {
        const typedModel = this as SPARQLScene;
        typedModel.setState({isClearModalOpen: false} as unknown as SPARQLSceneState)
    }

    public hideView = () => {
        const typedModel = this as SPARQLScene;
        typedModel.setState({showingView: false});
    }

    public showView = () => {
        const typedModel = this as SPARQLScene;
        typedModel.setState({showingView: true});
    }
}

export const queryEntities =  ['twin', 'ontology'] as const;
