import React from "react";
import { SceneComponentProps, SceneObjectUrlSyncConfig, SceneObjectUrlValues } from "@grafana/scenes";
import { AppEvents, rangeUtil } from "@grafana/data";
import { getAppEvents, locationService } from "@grafana/runtime";
import { ListSplitScene, ListSplitSceneState, PaginatedList } from "pages/listsplitview/ListSplitScene";
import { Experiment, mlService, Run, TrainingLogs, TrainingStatus } from "services/mlServices";
import { bentloyService, DeployedModel, DeployingOp, DeployError, parseDeployError } from "services/bentloyService";
import { describeApiError } from "services/baseClient";
import { prefixRoute } from "utils/utils.routing";
import { ROUTES } from "app-constants";
import { MachineLearningListRenderer } from "./MachineLearningListRenderer";
import { defaultModelTab, ownedByModel } from "./modelLifecycle";

/** Tabs of the view of a model; also the values accepted in the `?tab=` URL parameter. */
export const MODEL_VIEW_TABS = ['version', 'training', 'deployments', 'try'] as const;

/** Tabs of the view of a model. */
export type ModelViewTab = (typeof MODEL_VIEW_TABS)[number];

const isModelViewTab = (value: unknown): value is ModelViewTab => MODEL_VIEW_TABS.some((tab) => tab === value);

/**
 * Last training logs received for an experiment. kMLOps deletes the training pod about a minute after it
 * ends, so they are kept here (not in a component) to survive tab changes and remounts.
 */
export interface KeptTrainingLogs {
    logs: string;
    status: TrainingStatus;
    podName: string | null;
    podPhase: string | null;
    reason: string | null;
    /** The last response had no pod and no logs: kMLOps already removed it. */
    podGone: boolean;
    /** Epoch milliseconds when they were received. */
    receivedAt: number;
}

export interface MachineLearningListSceneState extends ListSplitSceneState {
    experiment: Experiment | undefined;
    /** Versions of the model (MLflow runs of its experiment), newest first. */
    runs: Run[];
    /** Version shown and deployed; the newest one by default. */
    selectedRunId?: string;
    /** Deployments of the selected model in Bentloy. */
    models: DeployedModel[];
    /** Deploy operations of the selected model. */
    operations: DeployingOp[];
    /** Every deployment and operation in Bentloy, of all models; loaded when "See all operations" opens. */
    allDeployments: DeployedModel[];
    allOperations: DeployingOp[];
    /** Set when the deployments service (Bentloy) could not be reached; the rest of the view still works. */
    deploymentsError?: string;
    activeTab: ModelViewTab;
    /** Deployment tried in "Try it" (its service name). */
    tryDeploymentId?: string;
    isOperationsOpen: boolean;
    deploying: boolean;
    inferring: boolean;
    /** Raw answer of Bentloy to the last prediction. */
    inferenceResult?: unknown;
    inferenceError?: string;
    /** How often the selected model reloads by itself, as a Grafana interval such as '5s'. '' means off. */
    autoRefreshInterval: string;
    /** True while refreshSelected is reloading the selected model. */
    refreshing: boolean;
    /** True while kMLOps cancels the training in progress and removes what it created. */
    cancelling: boolean;
    /** Training logs received in this session, by experiment name. In memory only; kept when switching models. */
    trainingLogs: Record<string, KeptTrainingLogs>;
}

/** Intervals offered by the Reload picker, besides Off. */
export const AUTO_REFRESH_INTERVALS = ['5s', '10s', '30s', '1m', '5m'];

const DEFAULT_STATE: Partial<MachineLearningListSceneState> = {
    runs: [],
    models: [],
    operations: [],
    allDeployments: [],
    allOperations: [],
    activeTab: 'version',
    isOperationsOpen: false,
    deploying: false,
    inferring: false,
    autoRefreshInterval: '5s',
    refreshing: false,
    cancelling: false,
    trainingLogs: {},
};

/**
 * Machine Learning models: one model is one MLflow experiment, and its runs are the versions. Deployments
 * come from Bentloy, which reports the run (version) each one serves.
 */
export class MachineLearningListScene extends ListSplitScene {

    static Component = ({ model }: SceneComponentProps<any>) => <MachineLearningListRenderer model={model as MachineLearningListScene} />;

    /** Keeps the active tab of the model in the URL (`?tab=`) so reloads and shared links open the same tab. */
    protected _urlSync = new SceneObjectUrlSyncConfig(this, { keys: ['tab'] });

    /**
     * Tab requested by the URL before the model it belongs to has loaded. On a reload the URL is applied
     * before the model arrives, and loading a different model resets the tab to its default; this keeps
     * the requested one so that load can use it instead. Consumed (cleared) by the first load.
     */
    private tabRequestedByUrl: ModelViewTab | undefined;

    constructor(initialState: Partial<MachineLearningListSceneState> = {}, routeBasePath?: string) {
        super('', { ...DEFAULT_STATE, ...initialState }, routeBasePath);
        this.fetch(true);

        // The timer belongs to the scene so it stops when the page is left and restarts when the interval changes
        this.addActivationHandler(() => {
            let stopTimer = this.startAutoRefresh();
            const subscription = this.subscribeToState((next, previous) => {
                const nextInterval = (next as unknown as MachineLearningListSceneState).autoRefreshInterval;
                if (nextInterval !== (previous as unknown as MachineLearningListSceneState).autoRefreshInterval) {
                    stopTimer();
                    stopTimer = this.startAutoRefresh();
                }
            });
            return () => {
                subscription.unsubscribe();
                stopTimer();
            };
        });
    }

    /** The tab only means something for a selected model, so the list view keeps a clean URL. */
    public getUrlState(): SceneObjectUrlValues {
        const { selected } = this.state;
        return { tab: selected ? this.modelState.activeTab : undefined };
    }

    /**
     * Applies `?tab=`. Without a valid tab the current one is kept: selecting another model pushes a URL
     * without `?tab`, and that model must start on its default tab (chosen when it loads).
     */
    public updateFromUrl(values: SceneObjectUrlValues): void {
        const requested = values.tab;
        if (!isModelViewTab(requested)) {
            this.tabRequestedByUrl = undefined;
            return;
        }
        // Only a model that is not loaded yet needs the tab remembered; for a loaded one it applies at once
        this.tabRequestedByUrl = this.modelState.experiment ? undefined : requested;
        if (requested !== this.modelState.activeTab) {
            this.setModelState({ activeTab: requested });
        }
    }

    private get modelState() {
        return this.state as unknown as MachineLearningListSceneState;
    }

    private setModelState(changes: Partial<MachineLearningListSceneState>) {
        this.setState(changes as Partial<ListSplitSceneState>);
    }

    public navigateToNew = (e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
        locationService.push(prefixRoute(`${ROUTES.Models}/new`));
    };

    /** Opens the training form to add a version to a model: only its name is fixed. */
    public navigateToNewVersion = (modelName: string) => {
        locationService.push(prefixRoute(`${ROUTES.Models}/new?model=${encodeURIComponent(modelName)}`));
    };

    override fetchItems = async (params?: { page?: number; pageSize?: number; search?: string }): Promise<PaginatedList> => {
        return await mlService.getExperiments(params);
    };

    override loadItem = async (id: string) => {
        const previous = this.modelState;
        // Deployments come from Bentloy, a separate service: if it is down or misconfigured,
        // the model and its versions (served by kMLOps) must still be shown.
        const deploymentsPromise = this.loadDeployments(id);
        const experiment = await mlService.getExperiment(id);
        // A model still training has no versions yet; that is not an error of the view
        const runs = await mlService.getAllRuns(id).catch(() => [] as Run[]);
        const deployments = await deploymentsPromise;

        // Reloading the same model keeps what the user chose, as long as it still exists
        const isSameModel = previous.experiment?.experimentName === experiment.experimentName;
        const keptRun = isSameModel && runs.some((run) => run.id === previous.selectedRunId) ? previous.selectedRunId : runs[0]?.id;
        const modelDeployments = ownedByModel(deployments.models ?? [], runs);
        const keptDeployment =
            isSameModel && modelDeployments.some((deployment) => deployment.id === previous.tryDeploymentId) ? previous.tryDeploymentId : undefined;

        const tabFromUrl = this.tabRequestedByUrl;
        this.tabRequestedByUrl = undefined;

        this.setModelState({
            experiment,
            runs,
            selectedRunId: keptRun,
            tryDeploymentId: keptDeployment,
            ...(isSameModel ? {} : { activeTab: tabFromUrl ?? (defaultModelTab(runs) as ModelViewTab), inferenceResult: undefined, inferenceError: undefined }),
            ...deployments,
        });
        return experiment;
    };

    /** Reloads the selected model without the loading overlay, e.g. while it trains or deploys. */
    refreshSelected = async () => {
        const { selected } = this.state;
        if (!selected) {
            return;
        }
        this.setModelState({ refreshing: true });
        try {
            await this.loadItem(selected);
        } catch (err) {
            // A failed background refresh keeps the last state on screen
            console.error('Could not refresh the model', err);
        } finally {
            this.setModelState({ refreshing: false });
        }
    };

    /** Changes how often the selected model reloads by itself; '' turns it off. */
    setAutoRefreshInterval = (interval: string) => this.setModelState({ autoRefreshInterval: interval });

    /** Starts the auto-refresh timer for the current interval and returns the function that stops it. */
    private startAutoRefresh(): () => void {
        const { autoRefreshInterval } = this.modelState;
        if (!autoRefreshInterval) {
            return () => {};
        }
        const timer = setInterval(() => {
            const { selected, loadingView, deleting } = this.state;
            const { refreshing, deploying, cancelling } = this.modelState;
            // Overlapping reloads would pile up on a slow server, and these actions reload by themselves
            if (!selected || refreshing || loadingView || deleting || deploying || cancelling) {
                return;
            }
            void this.refreshSelected();
        }, rangeUtil.intervalToMs(autoRefreshInterval));
        return () => clearInterval(timer);
    }

    /** Shows another version of the model: its details, and the one deployed from the Deployments tab. */
    selectRun = (runId: string) => {
        if (this.modelState.runs.some((run) => run.id === runId)) {
            this.setModelState({ selectedRunId: runId });
        }
    };

    setActiveTab = (activeTab: ModelViewTab) => this.setModelState({ activeTab });

    /** Stores the logs kMLOps just returned. A later response without text (pod gone) keeps the previous text. */
    keepTrainingLogs = (experimentName: string, response: TrainingLogs) => {
        const { trainingLogs } = this.modelState;
        this.setModelState({
            trainingLogs: {
                ...trainingLogs,
                [experimentName]: {
                    logs: response.logs || trainingLogs[experimentName]?.logs || '',
                    status: response.status,
                    podName: response.podName,
                    podPhase: response.podPhase,
                    reason: response.reason,
                    podGone: !response.available && response.podName === null,
                    receivedAt: Date.now(),
                },
            },
        });
    };

    /** Opens "Try it" with a deployment, e.g. from its card in the Deployments tab. */
    tryDeployment = (deploymentId: string) =>
        this.setModelState({ activeTab: 'try', tryDeploymentId: deploymentId, inferenceResult: undefined, inferenceError: undefined });

    selectTryDeployment = (deploymentId: string) =>
        this.setModelState({ tryDeploymentId: deploymentId, inferenceResult: undefined, inferenceError: undefined });

    /**
     * Loads the deployments and deploy operations of a model without ever throwing, so a Bentloy
     * failure only affects the deployments.
     */
    private async loadDeployments(experimentName: string): Promise<Pick<MachineLearningListSceneState, 'models' | 'operations' | 'deploymentsError'>> {
        try {
            const { deployed, ops } = await bentloyService.getAllModels({ experimentName });
            return { models: deployed.items, operations: ops.items, deploymentsError: undefined };
        } catch (err) {
            return { models: [], operations: [], deploymentsError: describeApiError(err, 'Could not load the deployments.') };
        }
    }

    private notify(kind: 'success' | 'warning' | 'error', title: string, message: string) {
        const alertTypes = { success: AppEvents.alertSuccess, warning: AppEvents.alertWarning, error: AppEvents.alertError };
        getAppEvents().publish({ type: alertTypes[kind].name, payload: [title, message] });
    }

    /**
     * Deploys the selected version with the given name. Resolves `{ kind: 'deployed' }` when Bentloy
     * accepted it; otherwise the classified failure. Name conflicts, invalid names and an unavailable
     * Kubernetes are left to the caller to present; any other failure is already notified here.
     */
    deployModel = async (deployedName: string, options: { overwrite?: boolean } = {}): Promise<{ kind: 'deployed' } | DeployError> => {
        const { experiment, runs, selectedRunId } = this.modelState;
        const run = runs.find((item) => item.id === selectedRunId) ?? runs[0];
        if (!experiment || !run) {
            return { kind: 'other', message: 'There is no version to deploy.' };
        }
        this.setModelState({ deploying: true });
        try {
            await bentloyService.postDeploy(deployedName, run.id, experiment.experimentName, options);
            this.notify('success', 'Deployment started', `${deployedName} is being deployed. Its progress is shown in Deployments.`);
            await this.refreshSelected();
            return { kind: 'deployed' };
        } catch (err) {
            const deployError = parseDeployError(err);
            if (deployError.kind === 'other') {
                this.notify('error', 'Deploy Error', deployError.message);
            }
            return deployError;
        } finally {
            this.setModelState({ deploying: false });
        }
    };

    /**
     * Deletes a deployment. `serviceName` is the `bentloy-model-*` name Bentloy lists (`DeployedModel.id`).
     * Only `status` decides the outcome; `message` is shown as Bentloy wrote it (it may say, for example,
     * that the image was kept because another deployment uses it).
     */
    deleteDeployment = async (serviceName: string) => {
        try {
            const result = await bentloyService.deleteModel(serviceName);
            if (result.status === 'success') {
                this.notify('success', 'Deployment deleted', result.message || `${serviceName} no longer serves predictions.`);
            } else if (result.status === 'partial_success') {
                // The service is gone; only the image in the registry is left behind
                this.notify('warning', 'Deployment deleted with warnings', result.message);
            } else {
                // Nothing was deleted: keep the deployment on screen
                this.notify('error', 'Delete Error', result.message || 'Could not delete the deployment.');
                return;
            }
        } catch (err) {
            this.notify('error', 'Delete Error', describeApiError(err, 'Could not delete the deployment.'));
            return;
        }
        await this.refreshSelected();
    };

    /**
     * Removes an operation from Bentloy's history. Bentloy deletes it in the background, so no success is
     * announced: the operation is reloaded and shows as "Deleting" until it disappears.
     */
    deleteOperation = async (operationId: string) => {
        try {
            const result = await bentloyService.deleteOperation(operationId);
            if (result.status === 'error') {
                this.notify('error', 'Delete Error', result.message || 'Could not delete the operation.');
            }
        } catch (err) {
            this.notify('error', 'Delete Error', describeApiError(err, 'Could not delete the operation.'));
        }
        await this.loadAndUpdateOperations();
    };

    /** Deletes the selected model, with all its versions, from kMLOps and MLflow. */
    override deleteSelected = async () => {
        const { selected } = this.state;
        if (!selected) {
            return;
        }
        this.setState({ deleting: true });
        try {
            await mlService.deleteExperiment(selected);
            this.notify('success', 'Model deleted', `${selected} and its versions were deleted.`);
            // The base delete() then moves the URL to the list, which clears the view through the route sync
            this.setModelState({ selected: null, deleting: false, experiment: undefined });
            this.fetch(true);
        } catch (err) {
            this.setState({ deleting: false });
            // 502: cleaning up the MLflow registry failed. The model is still there, so the user can retry
            if ((err as { status?: number } | undefined)?.status === 502) {
                const detail = describeApiError(err, '');
                this.notify('error', 'Delete Error', `Temporary problem deleting the model. Try again.${detail ? ` ${detail}` : ''}`);
                return;
            }
            this.notify('error', 'Delete Error', describeApiError(err, 'Could not delete the model.'));
        }
    };

    /**
     * Stops the training in progress. kMLOps removes it, and the whole model too when it had no other
     * versions; otherwise the existing versions are kept.
     */
    cancelTraining = async () => {
        const { selected } = this.state;
        if (!selected) {
            return;
        }
        this.setModelState({ cancelling: true });
        try {
            const result = await mlService.cancelTraining(selected);
            if (result.experimentDeleted) {
                this.notify('success', 'Training cancelled', `${selected} had no versions, so the model was deleted.`);
            } else {
                this.notify('success', 'Training cancelled', `The training of ${selected} was stopped. Its existing versions were kept.`);
            }
            if (!result.cleanupComplete) {
                // The training stays "cancelled" and kMLOps retries the cleanup by itself
                this.notify('warning', 'Cleanup incomplete', 'Cleanup incomplete; kMLOps will retry it automatically.');
            }
            if (result.experimentDeleted) {
                this.setModelState({ selected: null, experiment: undefined });
                if (this.routeBasePath) {
                    // In place of the deleted model's URL, so going back does not lead to a page that no longer exists
                    locationService.replace(this.routeBasePath);
                }
                this.fetch(true);
            } else {
                await this.refreshSelected();
                // fetch(true) keeps the selection; it reloads the list so the status badge of the model updates
                this.fetch(true);
            }
        } catch (err) {
            if ((err as { status?: number })?.status === 404) {
                this.notify('warning', 'Nothing to cancel', 'There is no training in progress to cancel.');
                await this.refreshSelected();
            } else {
                this.notify('error', 'Cancel Error', describeApiError(err, 'Could not cancel the training.'));
            }
        } finally {
            this.setModelState({ cancelling: false });
        }
    };

    /** Reloads every deployment and operation in Bentloy, and those of the selected model. */
    loadAndUpdateOperations = async () => {
        const { selected } = this.state;
        try {
            const { deployed, ops } = await bentloyService.getAllModels();
            this.setModelState({ allDeployments: deployed.items, allOperations: ops.items });
        } catch (err) {
            this.notify('error', 'Bentloy Error', describeApiError(err, 'Could not load the deploy operations.'));
        }
        if (selected) {
            this.setModelState(await this.loadDeployments(selected));
        }
    };

    openOperations = async () => {
        await this.loadAndUpdateOperations();
        this.setModelState({ isOperationsOpen: true });
    };

    closeOperations = () => this.setModelState({ isOperationsOpen: false });

    /** Sends one row (a prediction) or several (a batch) to the deployment chosen in "Try it". */
    predict = async (rows: Array<Record<string, unknown>>) => {
        const { models, tryDeploymentId } = this.modelState;
        const deployment = models.find((model) => model.id === tryDeploymentId);
        if (!deployment || rows.length === 0) {
            return;
        }
        this.setModelState({ inferring: true, inferenceError: undefined });
        try {
            const answer: any = rows.length === 1 ? await bentloyService.postPredict(deployment, rows[0]) : await bentloyService.postBatchPredict(deployment, rows);
            // Bentloy and the model service answer some failures with a 200 and an "error" field
            const failure = answer?.error ?? (Array.isArray(answer?.predictions) ? undefined : answer?.predictions?.error);
            this.setModelState({ inferenceResult: answer, inferenceError: failure ? String(failure) : undefined });
        } catch (err) {
            this.setModelState({ inferenceResult: undefined, inferenceError: describeApiError(err, 'The prediction failed.') });
        } finally {
            this.setModelState({ inferring: false });
        }
    };
}
