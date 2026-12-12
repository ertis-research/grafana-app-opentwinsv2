import React, { useRef, useState } from "react";
import { queryEntities, SPARQLScene, SPARQLSceneState } from "./SPARQLScene"
import { SceneComponentProps } from '@grafana/scenes';
import { Combobox, useStyles2, TextArea, Button, Modal, Icon} from "@grafana/ui";
import { getSPARQLStyles } from "./SPARQL.styles";
import { ListSplitRenderer } from "pages/listsplitview/ListSplitRenderer";
import { SPARQLBuilderRef, SPARQLQueryBuilder } from "./SPARQLQueryBuilder";



/** Renders a SPARQL binding safely: React cannot render objects, and the backend does not guarantee strings. */
function formatResultValue(value: unknown): string {
    if (typeof value === 'string') {
        return value;
    }
    if (value === null || value === undefined) {
        return '';
    }
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

export const SPARQLRenderer = ({model}: SceneComponentProps<any>) => {
    const styles = useStyles2(getSPARQLStyles);
    const typedModel = model as unknown as SPARQLScene;
    const state = typedModel.useState() as unknown as SPARQLSceneState;
    const isClearModalOpen = state.isClearModalOpen;

    const [useForm, setUseForm] = useState(true);
    const [formQuery, setFormQuery] = useState('');
    const [stringQuery, setStringQuery] = useState('');
    const [collapsed, setCollapsed] = useState(false);
    const [prevQueryResult, setPrevQueryResult] = useState(state.queryResult);
    const [prevError, setPrevError] = useState(state.error)

    const queryRef = useRef<SPARQLBuilderRef>(null);

    // ------------------------------ General Components ------------------------------

    const inputComponent = <div style={{width: '100%', height: '100%'}}>
        <Combobox
            options = {queryEntities.map((entity: string) => {return {label: entity.charAt(0).toUpperCase() + entity.slice(1), value: entity}})}
            onChange = {(e) => {model.updateEntity(e.value)}}
            value={state.selectedStructure}
            placeholder="Select structure"
        />
    </div>

    const currentQuery = useForm ? formQuery : stringQuery;
    const isQueryEmpty = currentQuery.trim() === '';
    // Single source of truth: the form's onSubmit (e.g. Enter key) bypasses the button's disabled state
    const canRunQuery = Boolean(state.selectedStructure && state.selected) && !isQueryEmpty;

    const handleSubmit = async () => {
        if (!canRunQuery) {
            return;
        }
        await typedModel.runQuery(currentQuery);
    }

    const handleClear = () => {
        if(useForm){
            queryRef.current?.triggerClear();
        }else{
            setStringQuery('');
        }
        typedModel.closeClearModal();
    }

    const handleUncollapse = () => {
        setCollapsed(false)
        model.hideView();
    }

    const handleCollapse = () => {
        setCollapsed(true);
        model.showView();
    }

    if (state.queryResult !== prevQueryResult) {
        setPrevQueryResult(state.queryResult);
        
        if (state.queryResult) {
            setCollapsed(true);
        }
    }else if(state.error !== prevError){
        setPrevError(state.error);
        if(state.error){
            setCollapsed(true);
        }
    }

    const viewComponent = (state.showQueryMessage || state.queryResult || state.error) && collapsed ? (
        <div className={styles.viewWrapper}>
            {!state.loadingView && <div style={{ width: '100%', height: '100%', display: 'flex' }}>
                {state.error && <span className={`${styles.queryMessage} ${styles.errorMessage}`}>{state.error}</span>}
                {(!state.error && (!state.queryResult || state.queryResult.length === 0)) &&
                    <span className={`${styles.queryMessage} ${styles.emptyMessage}`}>The result obtained from the query is empty</span>}
                
                {!state.error && state.queryResult && state.queryResult.length > 0 && 
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', flex: '1 1 0', minHeight: 0 }}>
                    <h2 style={{ marginTop: 0, marginBottom: '16px' }}>Query results</h2>
                    <div className={styles.resultViewWrapper}>
                        {state.queryResult.map((resultEntry, i) =>
                        <div key={i} className={styles.resultWrapper}>
                            {Object.entries(resultEntry).map(([key, value]) =>
                                <div key={key} className={styles.resultEntryWrapper}>
                                    <span className={styles.queryKey}>{key}</span>
                                    <span className={styles.queryValue}>{formatResultValue(value)}</span>
                                </div>)}
                        </div>)}
                    </div>
                </div>}
            </div>}
        </div>
    ) : (<></>);

    const headerComponent = (
        <div style={{
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-start',
            height: collapsed ? 'auto' : '100%',
            maxHeight: '100%',
            minHeight: '0'
        }}>
            <div className={styles.queryPreview}>
                <span style={{ flexShrink: '1' }}>Query:</span>
                {/* A non-breaking space keeps the preview box at its normal height while the query is empty */}
                <pre  style={{ flexGrow: '1', margin: '0' }}>{currentQuery || ' '}</pre>
            </div>
            
            <div className={`${styles.expanded} ${collapsed ? styles.expandedHide : ''} ${state.showQueryMessage || state.queryResult ? styles.queryLimited : ''}`}>
                <div style={{ width: '100%', height: '100%', justifyContent: 'start', overflow: 'hidden', minHeight: 0 }}>
                    <form className={`${styles.queryWrapper}`} onSubmit={(e) => { e.preventDefault(); handleSubmit() }}>
                        <div className={styles.headerWrapper}>
                            <div className={styles.graphTitle}>
                                {state.selectedStructure && state.selected ? `Run a query on ${state.selected} ${state.selectedStructure}` : `Select the ${state.selectedStructure ?? "structure"} to run a query on`}
                            </div>
                            <div className={styles.selector}>
                                <span onClick={() => setUseForm(true)} className={`${useForm ? styles.selected : ''}`}>Query builder</span>
                                <span onClick={() => setUseForm(false)} className={`${!useForm ? styles.selected : ''}`}>Raw</span>
                            </div>
                        </div>

                        <div className={styles.queryForm}>
                            {useForm && <SPARQLQueryBuilder ref={queryRef} updateQuery={setFormQuery} />}
                            {!useForm && <TextArea
                                value={stringQuery}
                                placeholder="SELECT ?s ?p ?o WHERE { ?s ?p ?o }"
                                onChange={(e) => setStringQuery(e.currentTarget.value)}
                                style={{ maxHeight: '100%', minHeight: '100%', height: '100%' }}
                            />}
                            {/* CLEAR CONFIRMATION MODAL */}
                            <Modal title="Clear confirmation" isOpen={isClearModalOpen} onDismiss={model.closeClearModal}>
                                <p>Are you sure you want to clear the {useForm ? "form" : "string"} query{useForm ? "and its custom fields" : ""}? This action cannot be undone.</p>
                                <Modal.ButtonRow>
                                    <Button variant="secondary" fill="outline" onClick={model.closeClearModal}>Cancel</Button>
                                    <Button variant="destructive" onClick={handleClear}>Clear {useForm ? "form" : "query"}</Button>
                                </Modal.ButtonRow>
                            </Modal>
                        </div>
                        <div style={{ display: 'flex', gap: '15px', marginTop: '15px', flexShrink: 0 }}>
                            <Button 
                                disabled={!canRunQuery}
                                onClick={(e) => { e.preventDefault(); handleSubmit(); }}
                                variant="primary" 
                                type='submit'>Run query</Button>
                            <Button onClick={(e) => { e.preventDefault(); model.openClearModal() }} variant="secondary" fill="outline">Clear</Button>
                        </div>
                    </form>
                </div>
            </div>
            
            {/* COLLAPSED DIV WITH BUTTON TO UNCOLLAPSE */}
            <div className={`${styles.collapsedReplacement} ${(state.queryResult || state.error) ? styles.collapsedShow : ''}`}>
                <div className={styles.innerContent}>
                    <Button variant="primary" fill='outline' onClick={() => !collapsed ? handleCollapse() : handleUncollapse()}>
                        <Icon name={collapsed ? "arrow-down" : "arrow-up"} />
                        {collapsed ? 'Uncollapse' : 'Collapse'}
                        <Icon name={collapsed ? "arrow-down" : "arrow-up"} />
                    </Button>
                </div>
            </div>
        </div>
    );
    
    return (<ListSplitRenderer
        model={model}
        inputComponent={inputComponent}
        viewComponent={viewComponent}
        entityName={state.selectedStructure === undefined ? 'entity' : state.selectedStructure}
        headerComponent={headerComponent}
        loadingMessage="Loading query results"
    />)
};
