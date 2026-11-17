import { SceneComponentProps } from "@grafana/scenes";
import { MachineLearningListScene, MachineLearningListSceneState } from "./MachineLearningListScene";
import { ListSplitRenderer } from "pages/listsplitview/ListSplitRenderer";
import React, { useState } from "react";
import { Button, Field, IconButton, Input, Modal, useStyles2 } from "@grafana/ui";
import { getMLListStyles } from "./machineLearningList.styles";
import { Experiment, Run } from "services/mlServices";
import { formatDate } from "components/Graph/thingDescription/ThingNode";
import { IncrementableListInputComponent } from "pages/connections/form/tabs/ConnectionBaseTab";


export const RunDetails: React.FC<{ run: Run }> = ({ run }) => {
  const styles = useStyles2(getMLListStyles);

  const formatDate = (ts?: number) => ts ? new Date(ts).toLocaleString() : 'N/A';

  const metrics = Object.entries(run.metrics || {})

  return (
    <div className={`${styles.card} ${styles.infoWrapper}`}>
      <div className={styles.header}>
        <h2 className={styles.title}>Model information</h2>
        <span className={styles.getStatusStyle(run.status)}>{run.status}</span>
      </div>

      <div className={styles.detailsList}>
        <div className={styles.detailItem}>
          <div className={styles.detailLabel}>Experiment ID</div>
          <div className={styles.detailValue}>{run.experimentId}</div>
        </div>
        <div className={styles.detailItem}>
          <div className={styles.detailLabel}>Run ID</div>
          <div className={styles.detailValue}>{run.id}</div>
        </div>
        <div className={styles.detailItem}>
          <div className={styles.detailLabel}>Source</div>
          <div className={styles.detailValue}>{run.source}</div>
        </div>
        {run.uri && (
          <div className={styles.detailItem}>
            <div className={styles.detailLabel}>URI</div>
            <div className={styles.detailValue}>{run.uri}</div>
          </div>
        )}
        <div className={`${styles.detailItem} ${styles.borderLess}`}>
          <div className={styles.detailLabel}>Time</div>
          <div className={styles.detailValue}>
            {formatDate(run.startTime)} — {formatDate(run.endTime)}
          </div>
        </div>
      </div>

      {/* Metrics Section */}
      <div className={styles.dataSection}>
        <div className={styles.sectionTitle}>Metrics</div>
        <div className={styles.detailsList} style={{ padding: 0 }}>
          {metrics.map(([key, value], index) => (
            <div className={`${styles.detailItem} ${index === (metrics.length - 1) ? styles.borderLess : ''}`} key={key}>
              <div className={styles.detailLabel}>{key}</div>
              <div className={styles.detailValue}>{value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Params Section rendered as monospace JSON payload */}
      <div className={styles.dataSection} style={{flexGrow: 1}}>
        <div className={styles.sectionTitle}>Parameters</div>
        <pre className={styles.dataPayload}>
          {JSON.stringify(run.params, null, 2)}
        </pre>
      </div>

      {/* Tags Section rendered as inline pills */}
      <div className={styles.dataSection}>
        <div className={styles.sectionTitle}>Tags</div>
        <div className={styles.badgeGroup}>
          {Object.entries(run.tags || {}).map(([key, value]) => (
            <span key={key} className={styles.tagBadge}>
              {key}: {value}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

export const ExperimentDetails: React.FC<{ experiment: Experiment }> = ({ experiment }) => {
  const styles = useStyles2(getMLListStyles);

  return (
    <div className={`${styles.card} ${styles.infoWrapper}`}>
      <div className={styles.header}>
        <h2 className={styles.title}>Model information</h2>
        {experiment.status && (
          <span className={styles.getStatusStyle(experiment.status)}>{experiment.status}</span>
        )}
      </div>

      <div className={styles.detailsList}>
        <div className={styles.detailItem}>
          <div className={styles.detailLabel}>MLFlow ID</div>
          <div className={styles.detailValue}>{experiment.mlflowId || 'N/A'}</div>
        </div>
        <div className={styles.detailItem}>
          <div className={styles.detailLabel}>Internal ID</div>
          <div className={styles.detailValue}>{experiment.internalId || 'N/A'}</div>
        </div>
        <div className={styles.detailItem}>
          <div className={styles.detailLabel}>Source</div>
          <div className={styles.detailValue}>{experiment.source}</div>
        </div>
        <div className={styles.detailItem}>
          <div className={styles.detailLabel}>Run</div>
          <div className={styles.detailValue}>{experiment.modelName || experiment.model || 'N/A'}</div>
        </div>
        <div className={styles.detailItem}>
          <div className={styles.detailLabel}>Location</div>
          <div className={styles.detailValue}>{experiment.location || 'N/A'}</div>
        </div>
        <div className={`${styles.detailItem} ${styles.borderLess}`}>
          <div className={styles.detailLabel}>CSV File</div>
          <div className={styles.detailValue}>{experiment.csvFilename || 'N/A'}</div>
        </div>
      </div>

      {/* Config Section */}
      {experiment.config && (
        <div className={styles.dataSection} style={{flexGrow: 1}}>
          <div className={styles.sectionTitle}>Configuration</div>
          <pre className={styles.dataPayload}>
            {JSON.stringify(experiment.config, null, 2)}
          </pre>
        </div>
      )}

      {/* Dependencies Section */}
      {experiment.dependencies && experiment.dependencies.length > 0 && (
        <div className={styles.dataSection}>
          <div className={styles.sectionTitle}>Dependencies</div>
          <div className={styles.badgeGroup}>
             {experiment.dependencies.map((dep, idx) => (
                <span key={idx} className={styles.tagBadge}>{dep}</span>
             ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const DeploymentsComponent: React.FC<{model: SceneComponentProps<any>}> = ({model}: SceneComponentProps<any>) => {
    const styles = useStyles2(getMLListStyles)
    const [deployName, setDeployName] = useState("");
    const typedModel = model as MachineLearningListScene;
    const state = typedModel.useState() as MachineLearningListSceneState;
    const { selected, runs, models, selectedModel, operations, isOperationsOpen, isDeleteOpen, deploying, idDelete, deleting, deploymentsError } = state

    return <div className={`${styles.deployWrapper} ${styles.card}`}>
        <div className={styles.header}>
          <h2 className={styles.title}>Deployments</h2>
          <Button
            icon="ellipsis-h"
            variant="secondary"
            fill="outline"
            onClick={ () => {typedModel.openOperations()}}
          >See operations</Button>
        </div>
        
        <Field
          label="Deployment name"
          description={`The name of the deployment of the model '${selected}'`}
          className={styles.deployField}
        >
          <form
            onSubmit={(e) => {e.preventDefault(); typedModel.deployModel(deployName);}}
            className={styles.deployForm}
          >
            <Input
              type="text"
              placeholder="Set the deployment name"
              value={deployName}
              onChange={(e) => setDeployName(e.currentTarget.value)}
              className={styles.deployInput}
            />
            <Button
              icon={`${deploying ? "spinner" : "rocket" }`}
              variant="primary"
              type="submit"
              className={styles.deployButton}
              disabled={deploying || runs.length===0 || !deployName || deployName.length === 0}
            >Deploy Model</Button>
          </form>
        </Field>

        {/* This should not lock the deploy button, as it's run in background */}
        {/* A collapsable menu where the user can show the on-going deployments  */}
        <h4 className={styles.currentDeploysTitle}>Available deployments for inference</h4>
        <div className={styles.modelsWrapper}>
          {deploymentsError && <span className={styles.emptyMessage}>Deployed models are unavailable: {deploymentsError}</span>}
          {!deploymentsError && (!models || models.length === 0) && <span className={styles.emptyMessage}>Currently there are no deployed models</span>}
          {(models!).map((model) => (
            <div 
              key={model.inferredModelName} 
              className={`${styles.model} ${deleting && idDelete === model.inferredModelName ? "" : ""} ${selectedModel === model.inferredModelName ? styles.selectedModel : ''}`}
              onClick={() => deleting && idDelete === model.inferredModelName ? {} : (selectedModel === model.inferredModelName ? typedModel.deselectModel() : typedModel.selectModel(model.inferredModelName))}
            >
                <span className={styles.modelTitle}>
                  {model.inferredModelName}
                  <IconButton 
                    name="trash-alt" 
                    aria-label="Delete deployment"
                    variant="destructive"
                    // onClick={() => {typedModel.deleteModel(model.serviceName)}}
                    onClick={() => {typedModel.openDelete(model.id)}}
                  />
                </span>
                <span className={styles.detailsList}>
                  <div className={styles.detailItem} style={{border: 0, gridTemplateColumns: '1fr', gap: '5px'}}>
                    <div className={styles.detailLabel}>Service name</div>
                    <div className={`${styles.detailValue} ${styles.borderLess}`}>{model.id}</div>
                  </div>
                </span>
             </div>
          ))}
        </div>

        {isOperationsOpen && (
          <Modal
            ariaLabel="Current operations"
            title={
            <div className={styles.customModalHeader}>
              <h3>Current operations</h3>
              <Button 
                size="md" 
                variant="secondary" 
                icon="sync" // Example icon, change to whatever you need
                onClick={() => {
                  typedModel.loadAndUpdateOperations()
                }}
              >
                Reload operations
              </Button>
            </div>
          }
            isOpen={true}
            onDismiss={typedModel.closeOperations}
            onClickBackdrop={typedModel.closeOperations}
          >
            {!operations || operations.length === 0  && 
                <span style={{width: '100%', display: 'flex', justifyContent: 'center'}}>There are no current deploying operations</span> 
            }
            {operations.length>0 && (
              <div className={styles.operationsList}>
                {operations.map((op) => (
                  <div key={op.id} className={styles.operation}>
                    <div className={styles.operationsHeader}>
                      <div className={styles.operationSubPart}>
                        <span style={{fontWeight: 500}}>{op.deployedName}</span>
                        <span className={styles.operationName}>{op.modelName}</span>
                      </div>
                      <div className={styles.operationSubPart}>
                        <span className={styles.getStatusStyle(op.status)}>{op.status}</span>
                        <IconButton 
                          name="trash-alt" 
                          aria-label="Delete operation"
                          variant="destructive"
                          disabled={isDeleteOpen}
                          // onClick={() => {typedModel.deleteOperation(op.id)}}
                          onClick={() => {typedModel.openDelete(op.id)}}
                        />
                      </div>
                    </div>
                    <div className={styles.detailsList} style={{padding: '5px 10px', paddingBottom: 0}}>
                      <div className={styles.detailItem}>
                        <div className={styles.detailLabel}>Image</div>
                        <div className={`${styles.detailValue}`}>{op.imageRef}</div>
                      </div>
                      <div className={styles.detailItem}>
                        <div className={styles.detailLabel}>Last update</div>
                        <div className={`${styles.detailValue} ${styles.borderLess}`}>{formatDate(op.updatedAt)}</div>
                      </div>
                    </div>
                    
                  </div>
                ))}
              </div>
            )}
            
            <Modal.ButtonRow>
              <Button variant="secondary" onClick={typedModel.closeOperations} fill="outline" disabled={isDeleteOpen}>
                Close
              </Button>
            </Modal.ButtonRow>
          </Modal>
        )}
        {isDeleteOpen && <Modal 
            title={`Delete ${isOperationsOpen ? "operation" : "deployment"}`}
            isOpen={true}
            className={styles.stackedModal}
            onDismiss={() => {if(!deleting){
              typedModel.closeDelete();
            }}}
            onClickBackdrop={() => {if(!deleting){
              typedModel.closeDelete();
            }}}>
              <p>
                Are you sure you want to delete selected {isOperationsOpen ? "operation" : "deployment"}?
                This action cannot be undone.
              </p>
              <Modal.ButtonRow>
                <Button variant="secondary" fill="outline" onClick={typedModel.closeDelete}>
                  Cancel
                </Button>
                <Button variant="destructive" disabled={deleting} onClick={() => {typedModel.handleDelete()}}>
                  Confirm Delete
                </Button>
              </Modal.ButtonRow>
        </Modal>
        }
    </div>
}

export const InferenceComponent: React.FC<{model: SceneComponentProps<any>}> = ({model}: SceneComponentProps<any>) => {
    const styles = useStyles2(getMLListStyles);
    const typedModel = model as MachineLearningListScene;
    const state = typedModel.useState() as unknown as MachineLearningListSceneState;
    const { selectedModel, inputStructure, emptyInput, inferenceResult } = state;
    const [inputData, setInputData] = useState<Array<Record<string, any>>>(emptyInput ? [emptyInput] : []);
    const [isDataExpanded, setIsDataExpanded] = useState(false)

    const updateInput = (index: number, key: string, newValue: any) => {
      const newInput = [...inputData];
      newInput[index] = { ...newInput[index], [key]: newValue };
      setInputData(newInput);
    }

    return <form 
        className={`${styles.inferenceWrapper} ${styles.card}`}
        onSubmit={(e) => {e.preventDefault(); typedModel.handlePredict(inputData, inputStructure ?? {}); setIsDataExpanded(true)}}
      >
        <div className={styles.header}>
          <h2 className={styles.title}>Inference</h2>
        </div>
        <div style={{display: 'flex', flexDirection: 'column', flex: '1 1 0', justifyContent: 'space-between'}}>
          {(!selectedModel || selectedModel === undefined) && <span style={{height:'100%', textAlign: 'center', alignContent: 'center'}}>There is no deployed model selected</span>}
          {selectedModel && selectedModel.length > 0 && 
            <>
              <div style={{padding: '10px', overflowY: 'auto'}}>
                <IncrementableListInputComponent
                  value={inputData}
                  setFunction={setInputData}
                  inputComponent={(val, func) => { 
                    return (
                    <div style={{width: '100%'}}>
                      {Object.entries(val).map(([key, value]) => {
                        const index = inputData.indexOf(val);
                        const id = `${index}_${key}`
                        return <div key={key} className={styles.inputRow}>
                          <label className={styles.inputLabel} htmlFor={id}>{key}</label>
                          {value !== "checkbox" && <Input
                            label={key}
                            value={value}
                            id={id}
                            onChange={(e) => updateInput(index, key, e.currentTarget.value)}
                            type={inputStructure ? inputStructure[key] : "text"}
                            placeholder={`Enter a ${inputStructure ? inputStructure[key] : "text"}`}
                            required
                          />}
                        </div>}
                      )}
                    </div>)
                  }}
                  defaultNewElement={emptyInput ?? {}}
                  notEmpty={true}
                />
              </div>
              <div style={{padding: '10px', display: 'flex', flexDirection: 'column'}}>
                <Button
                  type="submit"
                  variant="primary"
                  icon="play"
                  style={{width: '100%', justifyContent: 'center'}}
                >{inputData.length>1 ? "Batch predict" : "Predict"}</Button>

                {/* Toggle for Collapsible Section */}
                <div 
                    style={{
                        display: 'flex', 
                        justifyContent: 'center', 
                        cursor: 'pointer',
                        fontSize: '12px',
                        padding: '10px',
                        color: 'gray',
                        flexShrink: 0
                    }}
                    onClick={() => setIsDataExpanded(!isDataExpanded)}
                >
                    {isDataExpanded ? "▼ Hide Data" : "▶ Show Data"}
                </div>

                {/* Collapsible Content */}
                {isDataExpanded && (
                    <div className={styles.dataSection}>
                        <h3 className={styles.sectionTitle}>Payload Data</h3>
                        <pre className={styles.dataPayload}>
                            {JSON.stringify(inferenceResult, null, 2)}
                        </pre>
                    </div>
                )}
              </div>
              
            </>}
        </div>
    </form>
}

export const MachineLearningListRenderer = ({model}: SceneComponentProps<any>) => {
    const typedModel = model as MachineLearningListScene;
    const state = typedModel.useState() as unknown as MachineLearningListSceneState;
    const { experiment, runs } = state;
    const styles = useStyles2(getMLListStyles)

    const inputComponent = <Button
        variant="primary"
        style={{height:'100%', width:'100%'}}
        icon="plus"
        onClick={(e) => {typedModel.navigateToNew(e)}}
        >Add model</Button>;
        
    const viewComponent = 
    <div style={{display:'flex', flexDirection: 'column', height: '100%', width: '100%', overflowY: 'auto'}}>
      <div className={styles.mlViewWrapper}>
          {experiment && (!runs || runs.length === 0) && <ExperimentDetails experiment={experiment}/>}
          {runs && runs.length > 0 && <RunDetails run={runs[0]}/>}
          <div className={`${styles.funcWrapper}`}>
              <DeploymentsComponent model={model}/>
              <InferenceComponent model={model}/>
          </div>

      </div>
    </div>

    // const viewComponent = <div>
        
    //     {experiment && <ExperimentDetails experiment={experiment}/>}
    //     {runs && runs.map((model) => <RunDetails run={model}/>)}
    // </div>

    return <ListSplitRenderer
        model={model}
        inputComponent={inputComponent}
        viewComponent={viewComponent}
        entityName={"model"}
        showReloadButton={true}
    />
}
