import { SceneComponentProps } from "@grafana/scenes";
import { SPARQLRenderer } from "./SPARQLRenderer";
import { ListSplitScene, ListSplitSceneState } from "pages/listsplitview/ListSplitScene";
import React from "react";
import { twinsService, SparqlQueryResultRow } from "services/twinsService";
import { ontologyService } from "services/ontologyService";
import { describeApiError } from "services/baseClient";

/**
 * Makes the backend's dotNetRDF parse error readable: the first line repeats the whole query (which can be long), and
 * the "[Token at Line 1 Column 8 to Line 1 Column 13]" position is turned into a trailing "(line 1, column 8)".
 * Messages that do not match these patterns pass through unchanged.
 */
function describeSparqlSyntaxError(message: string): string {
    return message
        .replace(/^The format of the SparQL query "[\s\S]*" is wrong:/, 'The SPARQL query has a syntax error:')
        .replace(/^\[\w+ at Line (\d+) Column (\d+)[^\]]*\]\s*(.*)$/gm, '$3 (line $1, column $2)');
}

export interface SPARQLSceneState extends ListSplitSceneState{
    loadingQuery: boolean;
    isClearModalOpen: boolean;
    // showQueryResult: boolean;
    queryResult: SparqlQueryResultRow[] | undefined;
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

    /** Controller of the query in flight, so a newer run can cancel the previous one. */
    private queryAbortController: AbortController | undefined;

    public runQuery = async (query: string) => {
        const { selectedStructure, selected } = this.state as SPARQLSceneState;
        if (query.trim() === '' || !selectedStructure || !selected) {
            return;
        }

        this.queryAbortController?.abort();
        const abortController = new AbortController();
        this.queryAbortController = abortController;

        this.setState({ showingView: true, loadingView: true, error: null, queryResult: undefined } as Partial<SPARQLSceneState>);
        try {
            const rows =
                selectedStructure === 'twin'
                    ? await twinsService.postQueryTwin(selected, query, abortController.signal)
                    : await ontologyService.postQueryOntology(selected, query, abortController.signal);
            // A newer run owns the view now: its spinner and result must not be overwritten
            if (abortController.signal.aborted) {
                return;
            }
            this.setState({ loadingView: false, queryResult: rows ?? [] } as Partial<SPARQLSceneState>);
        } catch (err: unknown) {
            if (abortController.signal.aborted) {
                return;
            }
            const message = describeSparqlSyntaxError(describeApiError(err, 'The query could not be run'));
            this.setState({ loadingView: false, error: message } as Partial<SPARQLSceneState>);
        }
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
