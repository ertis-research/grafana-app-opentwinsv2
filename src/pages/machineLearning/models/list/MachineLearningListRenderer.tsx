import React, { useEffect } from "react";
import { SceneComponentProps } from "@grafana/scenes";
import { Alert, Button, Tab, TabsBar, useStyles2 } from "@grafana/ui";
import { ListSplitRenderer } from "pages/listsplitview/ListSplitRenderer";
import type { MachineLearningListScene, MachineLearningListSceneState, ModelViewTab } from "./MachineLearningListScene";
import { hasKmlopsTraining, hasTrainedVersion, isOperationPending, modelStage, ownedByModel, pickShownTab } from "./modelLifecycle";
import { TrainingTab } from "./TrainingTab";
import { ModelOverview } from "./ModelOverview";
import { VersionTab } from "./VersionTab";
import { DeploymentsTab } from "./DeploymentsTab";
import { TryItTab } from "./TryItTab";
import { getModelViewStyles } from "./modelView.styles";
import { getOpenTwinsPermissions } from "utils/utils.permissions";

/** While the model trains or deploys, its view refreshes itself this often. */
const REFRESH_WHILE_BUSY_MS = 15000;

const TABS: Array<{ id: ModelViewTab; label: string; icon: 'info-circle' | 'graph-bar' | 'rocket' | 'play' }> = [
    { id: 'training', label: 'Training job', icon: 'graph-bar' },
    { id: 'version', label: 'Version', icon: 'info-circle' },
    { id: 'deployments', label: 'Deployments', icon: 'rocket' },
    { id: 'try', label: 'Try it', icon: 'play' },
];

/**
 * Models: the list on the left and, for the selected model, a summary of where it is in the Machine
 * Learning workflow with tabs for its version, its deployments and trying its predictions.
 */
export const MachineLearningListRenderer = ({ model }: SceneComponentProps<any>) => {
    const scene = model as MachineLearningListScene;
    const state = scene.useState() as unknown as MachineLearningListSceneState;
    const { selected, experiment, runs, selectedRunId, models, operations, activeTab, tryDeploymentId, trainingLogs } = state;
    const styles = useStyles2(getModelViewStyles);

    // Bentloy reports the version (run) of every deployment: those of this model's versions are its own
    const deployments = ownedByModel(models, runs);
    const modelOperations = ownedByModel(operations, runs);
    const stage = selected && experiment ? modelStage(experiment, runs, deployments, modelOperations) : undefined;
    const selectedRun = runs.find((run) => run.id === selectedRunId);
    const isBusy = stage?.id === 'queued' || stage?.id === 'training' || modelOperations.some(isOperationPending);

    useEffect(() => {
        if (!isBusy) {
            return;
        }
        const interval = setInterval(scene.refreshSelected, REFRESH_WHILE_BUSY_MS);
        return () => clearInterval(interval);
    }, [isBusy, scene]);

    // "Try it" starts with a deployment of the version shown, or else the first one of the model
    const defaultDeployment = deployments.find((deployment) => deployment.runId === selectedRunId) ?? deployments[0];
    useEffect(() => {
        if (activeTab === 'try' && !tryDeploymentId && defaultDeployment) {
            scene.selectTryDeployment(defaultDeployment.id);
        }
    }, [activeTab, tryDeploymentId, defaultDeployment, scene]);

    // Viewers can try deployed models but not train new ones
    const addModelButton = !getOpenTwinsPermissions().canEdit ? null : (
        <Button variant="primary" style={{ height: '100%', width: '100%' }} icon="plus" onClick={(e) => scene.navigateToNew(e)}>
            Add model
        </Button>
    );

    const tabCounts: Partial<Record<ModelViewTab, number>> = { deployments: deployments.length };

    // Deploying needs a trained version, and trying needs a deployment. Deployments stays open while the
    // model has some, so they can still be removed after its versions are gone.
    const trained = hasTrainedVersion(runs);
    const hasKeptLogs = Boolean(experiment && trainingLogs[experiment.experimentName]?.logs);
    const unavailableTabs: Partial<Record<ModelViewTab, string>> = {
        version: runs.length > 0 ? undefined : 'No trained version yet. Follow the training in Training job.',
        training: hasKmlopsTraining(experiment, hasKeptLogs) ? undefined : 'This model was registered directly in MLflow; there is no kMLOps training data.',
        deployments:
            trained || deployments.length > 0 || modelOperations.length > 0 ? undefined : 'Available once a version of the model finishes training',
        try:
            deployments.length > 0 ? undefined : trained ? 'Deploy a version to try its predictions' : 'Available once a version of the model is trained and deployed',
    };
    const shownTab = pickShownTab(activeTab, TABS.map((tab) => tab.id), unavailableTabs);

    const nothingToShow = TABS.every((tab) => unavailableTabs[tab.id] !== undefined);

    const view = (
        <div className={styles.tabs}>
            <TabsBar>
                {TABS.map((tab) => (
                    <Tab
                        key={tab.id}
                        label={tab.label}
                        icon={tab.icon}
                        counter={tabCounts[tab.id]}
                        active={shownTab === tab.id}
                        disabled={unavailableTabs[tab.id] !== undefined}
                        tooltip={unavailableTabs[tab.id]}
                        onChangeTab={() => scene.setActiveTab(tab.id)}
                    />
                ))}
            </TabsBar>
            {nothingToShow && (
                <Alert className={styles.nothingToShow} severity="info" title="Nothing to show for this model yet">
                    It has no trained versions in MLflow and no training job in kMLOps.
                </Alert>
            )}
            {!nothingToShow && (
            <div className={styles.tabContent}>
                {shownTab === 'version' && selectedRun && <VersionTab run={selectedRun} experimentName={experiment?.experimentName} />}
                {shownTab === 'training' && <TrainingTab scene={scene} experiment={experiment} />}
                {shownTab === 'deployments' && <DeploymentsTab scene={scene} deployments={deployments} operations={modelOperations} />}
                {shownTab === 'try' && <TryItTab scene={scene} deployments={deployments} />}
            </div>
            )}
        </div>
    );

    return (
        <ListSplitRenderer
            model={model}
            inputComponent={addModelButton}
            headerComponent={<ModelOverview scene={scene} stage={stage} />}
            viewComponent={view}
            entityName="model"
            loadingMessage="Loading model"
            listTitle="Models"
            listIcon="layer-group"
            emptyStateIcon="layer-group"
        />
    );
};
