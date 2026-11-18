import { SceneComponentProps } from "@grafana/scenes";
import { ListSplitScene, ListSplitSceneState, PaginatedList } from "pages/listsplitview/ListSplitScene";
import { MachineLearningListRenderer } from "./MachineLearningListRenderer";
import React from "react";
import { getAppEvents, locationService } from "@grafana/runtime";
import { Experiment, mlService, Run } from "services/mlServices";
import { bentloyService, DeployedModel, DeployingOp } from "services/bentloyService";
import { AppEvents } from "@grafana/data";
import { describeApiError } from "services/baseClient";
import { prefixRoute } from "utils/utils.routing";
import { ROUTES } from "app-constants";

export interface MachineLearningListSceneState extends ListSplitSceneState{
    experiment: Experiment | undefined,
    runs: Run[],
    models: DeployedModel[],
    operations: DeployingOp[]
    selectedModel: string | undefined,
    isOperationsOpen: boolean,
    deploying: boolean,
    isDeleteOpen: boolean,
    idDelete: string | undefined,
    inferring: boolean,
    inputStructure?: Record<string, string>,
    emptyInput?: Record<string, any>,
    inferenceResult?: Record<string, any>,
    /** Set when the deployments service (Bentloy) could not be reached; the rest of the view still works. */
    deploymentsError?: string,
}

export class MachineLearningListScene extends ListSplitScene{

    static Component = ({model}: SceneComponentProps<any>) => {
        const typedModel = model as MachineLearningListScene;
        return <MachineLearningListRenderer model={typedModel}/>
    }

    constructor(initialState: Partial<MachineLearningListSceneState> = {}){
        super('', initialState);
        this.fetch(true);
    }


    //Go to form page navigation method
    public navigateToNew = (e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
        locationService.push(prefixRoute(`${ROUTES.InferenceModels}/new`));
    }

    override fetchItems = async (params?: { page?: number; pageSize?: number; search?: string; }): Promise<PaginatedList> => {
        return await mlService.getExperiments(params)
    }

    override loadItem = async (id: string) => {
        // Deployments come from Bentloy, a separate service: if it is down or misconfigured,
        // the experiment and its runs (served by the ML API) must still be shown.
        const deploymentsPromise = this.loadDeployments();
        const experiment = await this.loadExperiment(id); //return this because this is the main itenm + it shows the json
        const runs = (await this.loadRun(id)) ?? [] ;
        const inputStructure = runs.items.length > 0 ? this.getInputDataStructure(runs.items[0]) : undefined;
        const emptyInput = inputStructure !== undefined ? this.getEmptyInputSample(inputStructure) : undefined
        this.setState({
            experiment: experiment,
            runs: runs.items,
            inputStructure: inputStructure,
            emptyInput: emptyInput,
            ...(await deploymentsPromise),
        } as MachineLearningListSceneState)
        return experiment;
    }

    /**
     * Loads deployed models and deploy operations without ever throwing, so a Bentloy
     * failure only affects the deployments panel.
     */
    private async loadDeployments(): Promise<Pick<MachineLearningListSceneState, 'models' | 'operations' | 'deploymentsError'>> {
        try {
            const { deployed, ops } = await this.loadModels();
            return { models: deployed.items, operations: ops.items, deploymentsError: undefined };
        } catch (err) {
            return { models: [], operations: [], deploymentsError: describeApiError(err, 'Could not load deployed models') };
        }
    }

    loadRun = async (experimentName: string) => {
        const runs = await mlService.getRuns(experimentName) ?? [];
        return runs as any
    }

    async loadExperiment(experimentName: string){
        const experiment = await mlService.getExperiment(experimentName);
        return experiment as any
    }

    async loadModels(){
        const models = await bentloyService.getModels()
        console.log(models)
        return models as any;
    }

    async deployModel(deployedName: string){
        // OBJECTIVE PAYLOAD:
        // {
        //     "model_name": "string", //OPTIONAL Same as model_name?
        //     "model_version": "latest", //FIXED 
        //     "namespace": "", // OPTIONAL
        //     "replicas": 1,  //FIXED
        //     "run_id": "", //Param
        //     "tracking_uri": "", // OPTIONAL
        //     "model_uri": "", //FIXED: runs:/<RUNID>/ludwig-model
        //     "target_image": "", //OPTIONAL (Can be built + no need to know registry)
        //     "insecure_registry_tls": false,
        //     "deployed_name": "", //Input
        //     "append_date": false //FIXED
        // }
        this.setState({deploying: true} as MachineLearningListSceneState);
        const { experiment, runs } = this.state as unknown as MachineLearningListSceneState;
        if(!experiment || runs.length === 0)
            {return;}
        const response = await bentloyService.postDeploy(deployedName, runs[0].id, experiment.experimentName);

        // Successful response is of form:
        // return {
        //     "operation_id": operation_id,
        //     "status": "queued",
        //     "model_name": model_name,
        //     "deployed_name": deployed_name,
        //     "namespace": namespace,
        //     "image_ref": target_image,
        //     "k8s_job": job_name,
        // }

        const appEvents = getAppEvents();
        appEvents.publish({
            type: AppEvents.alertSuccess.name,
            payload: [`Successfully sent ${response.model_name ?? "model"} to deploy. To check status, see operations.`],
        });

        this.setState({deploying: false} as MachineLearningListSceneState)
    }

    selectModel(modelName: string){
        this.setState({selectedModel: modelName} as MachineLearningListSceneState);
    }

    deselectModel(){
        this.setState({selectedModel: undefined} as MachineLearningListSceneState);
    }

    loadAndUpdateOperations = async () => {
        const { ops } = await this.loadModels();
        this.setState({operations: ops.items} as MachineLearningListSceneState);
    }

    openOperations = async () => {
        const { deployed , ops } = await this.loadModels();
        this.setState({models: deployed.items, operations: ops.items, isOperationsOpen: true} as MachineLearningListSceneState);
    }

    closeOperations = () => {
        this.setState({isOperationsOpen: false} as MachineLearningListSceneState)
    }

    async handleDelete(){
        const { idDelete, isOperationsOpen } = this.state as unknown as MachineLearningListSceneState;
        if(!idDelete){
            return;
        }
        console.log(isOperationsOpen)
        this.setState({deleting: true, error: null});

        try{
            if(isOperationsOpen){
                await bentloyService.deleteOperation(idDelete);
            }else{
                await bentloyService.deleteModel(idDelete);
            }
        }catch (err) {
            this.setState({deleting: false, error: String(err ?? "An error ocurred")});
            return;
        }

        const appEvents = getAppEvents();
        appEvents.publish({
            type: AppEvents.alertSuccess.name,
            payload: [`Successfully deleted ${idDelete} ${isOperationsOpen ? "operation" : "model"}.`],
        });

        const {deployed, ops} = await this.loadModels();
        this.setState({deleting: false, isDeleteOpen: false, idDelete: undefined, models: deployed.items, operations: ops.items} as MachineLearningListSceneState);
    }

    openDelete = async (id: string) => {
        this.setState({isDeleteOpen: true, idDelete: id} as MachineLearningListSceneState);
    }

    closeDelete = () => {
        this.setState({isDeleteOpen: false} as MachineLearningListSceneState);
    }

    async handlePredict(inputData: Array<Record<string, any>>, structure: Record<string, string>){
        const {models, selectedModel} = this.state as unknown as MachineLearningListSceneState
        this.setState({inferring: true} as MachineLearningListSceneState)

        try{
            const selectedModelObject = models.filter((model: DeployedModel) => model.inferredModelName === selectedModel)[0]
            console.log(selectedModelObject)
            const response = inputData.length === 1 ? bentloyService.postPredict(selectedModelObject, inputData[0]) : bentloyService.postBatchPredict(selectedModelObject, inputData) as Record<string, any>
            
            this.setState({
                inferenceResult: await response,
                inferring: false
            } as MachineLearningListSceneState)
        }catch (err){
            this.setState({inferring: false, error: err} as MachineLearningListSceneState)
        }        
    }

    getInputDataStructure(run: Run): Record<string, string> | undefined {
        const params = run.params;

        if (!params["input_features"]) {
            return undefined;
        }

        let inputs: Array<Record<string, any>>;

        try {
            // Parse the string into an array of objects
            const rawString = params["input_features"] as string;
        
            // 2. Replace single quotes with double quotes to make it valid JSON
            const validJsonString = rawString.replace(/'/g, '"');
            
            // 3. Parse the sanitized string
            inputs = JSON.parse(validJsonString);
        } catch (error) {
            console.error("Error parsing input_features:", error);
            return undefined; // Return undefined if the string is invalid JSON
        }

        return Object.fromEntries(
            inputs.map((record: Record<string, any>) => [
                record["name"] as string, 
                record["type"] === "numerical" ? "number" : record["type"] === "binary" ? "checkbox" : "text"
            ])
        );
    }

    getEmptyInputSample(structure: Record<string, string>): Record<string, any> {
        // Convert the object into an array of [key, type] pairs, map them to default values, 
        // and convert back into an object.
        return Object.fromEntries(
            Object.entries(structure).map(([key, featureType]) => {
                let defaultValue: any;

                switch (featureType) {
                    case "category":
                    case "text":
                        defaultValue = "";
                        break;
                    case "numerical":
                        defaultValue = 0;
                        break;
                    case "binary":
                        defaultValue = false;
                        break;
                    default:
                        defaultValue = null; // Fallback for unknown types
                        break;
                }

                return [key, defaultValue];
            })
        );
    }
}
