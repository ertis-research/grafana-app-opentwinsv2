import React, { useState } from 'react';
import { rangeUtil } from '@grafana/data';
import { SceneComponentProps } from '@grafana/scenes';
import { locationService } from '@grafana/runtime';
import { Alert, Badge, Button, ConfirmModal } from '@grafana/ui';
import { ThingDetailsScene, ThingDetailsSceneState } from 'pages/things/details/ThingDetailsScene';
import { ThingDetailsSceneRenderer } from 'pages/things/details/ThingDetailsRenderer';
import { WoTThing } from 'types/wot.types';
import { describeApiError } from 'services/baseClient';
import { inferencePipelinesService, InferencePipelineStatus, PipelineExecution } from 'services/inferencePipelinesService';
import { StateWrapper, thingService } from 'services/thingService';
import { buildPipelineThingState, isPipelineThingId, mlUrls, pipelineFromThing, pipelineIdFromRoute } from '../pipelineThing';
import { PipelineTabsManager } from './PipelineTabs';

/**
 * Outcome of the last control action. Run, pause, resume and reload are reported inside the pipeline tab, where
 * their buttons are; a failed delete is reported under the page header, as its button is in the header.
 */
export interface PipelineActionMessage {
  severity: 'success' | 'error';
  text: string;
  /** Action the message belongs to; undefined for a failed reload. */
  action?: PipelineAction;
}

/** Control action in flight; pausing and resuming take about 11 seconds, so the tab says so while they run. */
export type PipelineAction = 'run' | 'pause' | 'resume' | 'delete';

export interface PipelineDetailsSceneState extends ThingDetailsSceneState {
  executions: PipelineExecution[];
  /** The executions are read from Kubernetes separately: the pipeline is still shown when they fail. */
  executionsError?: string;
  runningAction?: PipelineAction;
  actionMessage?: PipelineActionMessage;
  /** How often the pipeline reloads by itself, as a Grafana interval such as '10s'. '' means off. */
  autoRefreshInterval: string;
  /** True while a reload (manual or automatic) is in flight. */
  isRefreshing: boolean;
}

/**
 * Controls of the details header, visible on every tab: status, edit, duplicate and delete.
 * Run, pause and reload live in the pipeline tab. All actions are disabled while one is running,
 * as the API handles one change at a time.
 */
const PipelineHeaderActions = ({ model }: { model: PipelineDetailsScene }) => {
  const { thing, runningAction } = model.useState();
  const [isDeleteModalOpen, setDeleteModalOpen] = useState(false);
  const pipeline = pipelineFromThing(thing);
  const isActionRunning = runningAction !== undefined;
  const isActive = pipeline.status === 'active';

  return (
    <>
      <Badge text={pipeline.status} color={isActive ? 'green' : 'orange'} />
      <Button
        variant="secondary"
        icon="pen"
        tooltip="Edit pipeline"
        aria-label="Edit pipeline"
        onClick={() => locationService.push(mlUrls.editPipeline(pipeline.id))}
        disabled={isActionRunning}
      />
      <Button
        variant="secondary"
        icon="copy"
        tooltip="Duplicate pipeline"
        aria-label="Duplicate pipeline"
        onClick={() => locationService.push(mlUrls.duplicatePipeline(pipeline.id))}
        disabled={isActionRunning}
      />
      <Button
        variant="destructive"
        fill="outline"
        icon={runningAction === 'delete' ? 'spinner' : 'trash-alt'}
        tooltip="Delete pipeline"
        aria-label="Delete pipeline"
        onClick={() => setDeleteModalOpen(true)}
        disabled={isActionRunning}
      />
      <ConfirmModal
        isOpen={isDeleteModalOpen}
        title="Delete pipeline"
        body={`Delete the pipeline "${pipeline.name}"? Its Kubernetes CronJob is removed and it will not run again.`}
        confirmText="Delete"
        onConfirm={() => {
          setDeleteModalOpen(false);
          void model.deletePipeline();
        }}
        onDismiss={() => setDeleteModalOpen(false)}
      />
    </>
  );
};

/** Failed delete, under the header so it shows on every tab; the other outcomes are shown in the pipeline tab. */
const PipelineHeaderNotices = ({ model }: { model: PipelineDetailsScene }) => {
  const { actionMessage } = model.useState();
  if (actionMessage?.action !== 'delete') {
    return null;
  }
  return <Alert severity={actionMessage.severity} title={actionMessage.text} onRemove={model.clearActionMessage} />;
};

/**
 * Details of an inference pipeline: the Thing tabs plus its schedule, inputs and runs. The `thing` of the state
 * is the Thing Description exactly as the API returned it, since edits of the Thing tabs PUT the whole TD back.
 */
export class PipelineDetailsScene extends ThingDetailsScene<PipelineDetailsSceneState> {
  static override tabManager = new PipelineTabsManager();
  static override tabs = this.tabManager.getTabs();
  // `any` as in connections: the renderer is typed with the base scene, whose Component type differs
  static override Component = ({ model }: SceneComponentProps<any>) => (
    <ThingDetailsSceneRenderer
      model={model}
      tabs={this.tabs}
      headerActions={<PipelineHeaderActions model={model} />}
      notices={<PipelineHeaderNotices model={model} />}
    />
  );

  /** @param pipelineIdParam Thing id of the pipeline, as it appears in the page URL (encoded or not). */
  public constructor(pipelineIdParam: string) {
    super(pipelineIdFromRoute(pipelineIdParam), {
      executions: [],
      activeTab: 'overview',
      autoRefreshInterval: '10s',
      isRefreshing: false,
    });
    this.addActivationHandler(() => {
      let stopTimer = this.startAutoRefresh();
      const subscription = this.subscribeToState((next, previous) => {
        if (next.autoRefreshInterval !== previous.autoRefreshInterval) {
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

  public setAutoRefreshInterval = (interval: string): void => this.setState({ autoRefreshInterval: interval });

  /** Starts the timer for the current interval and returns the function that stops it. */
  private startAutoRefresh(): () => void {
    const { autoRefreshInterval } = this.state;
    if (!autoRefreshInterval) {
      return () => {};
    }
    const timer = setInterval(() => {
      // Overlapping reloads would pile up on a slow server, and an action reloads by itself when it ends
      if (this.state.isLoading || this.state.isRefreshing || this.state.runningAction) {
        return;
      }
      void this.refreshSilently();
    }, rangeUtil.intervalToMs(autoRefreshInterval));
    return () => clearInterval(timer);
  }

  /** Automatic reload: a failure is not reported, since the next tick tries again. */
  private async refreshSilently(): Promise<void> {
    this.setState({ isRefreshing: true });
    try {
      await this.refreshPipeline();
    } finally {
      if (this.isActive) {
        this.setState({ isRefreshing: false });
      }
    }
  }

  public override async _fetchThingData(): Promise<void> {
    const { thingId } = this.state;
    this._abortController?.abort();
    this._abortController = new AbortController();
    const { signal } = this._abortController;
    // An old numeric link, or any id of another service, is not a pipeline: there is nothing to ask for
    if (!isPipelineThingId(thingId)) {
      this.setState({ thing: null, isLoading: false });
      return;
    }
    this.setState({ isLoading: true });

    const [pipelineResult, runsResult] = await Promise.allSettled([
      inferencePipelinesService.getPipeline(thingId, signal),
      inferencePipelinesService.getRuns(thingId, signal),
    ]);
    if (!this.isActive || signal.aborted) {
      return;
    }
    if (pipelineResult.status === 'rejected') {
      console.error('Error loading the inference pipeline:', pipelineResult.reason);
      this.setState({ thing: null, isLoading: false });
      return;
    }
    const thing = pipelineResult.value;
    this.setState({
      thing,
      thingState: buildPipelineThingState(thing, new Date().toISOString()),
      ...this.runsStateFrom(runsResult),
      isLoading: false,
    });
    // Not awaited: the pipeline is already on screen, and the state of its extra properties is a nice-to-have
    void this.loadStateOfExtraProperties(thing, signal);
  }

  protected override async fetchThingDescription(thingId: string): Promise<WoTThing> {
    return inferencePipelinesService.getPipeline(thingId);
  }

  /**
   * Reads the real state of the Thing for the properties people added to it, since the six configuration
   * properties are their `const`. Any failure is ignored: those properties just show no value.
   */
  private async loadStateOfExtraProperties(thing: WoTThing, signal: AbortSignal): Promise<void> {
    let realState: StateWrapper;
    try {
      realState = await thingService.getThingStateById(thing.id, false);
    } catch {
      return;
    }
    if (!this.isActive || signal.aborted || this.state.thing?.id !== thing.id) {
      return;
    }
    this.setState({ thingState: buildPipelineThingState(this.state.thing ?? thing, new Date().toISOString(), realState) });
  }

  /**
   * Reloads the pipeline and its runs without the full-page spinner, keeping the active tab. Never touches the
   * action message, so a failed action keeps its error visible while the real state is read back.
   * @returns why the pipeline could not be reloaded, if so.
   */
  public refreshPipeline = async (): Promise<string | undefined> => {
    const { thingId } = this.state;
    const [pipelineResult, runsResult] = await Promise.allSettled([
      inferencePipelinesService.getPipeline(thingId),
      inferencePipelinesService.getRuns(thingId),
    ]);
    if (!this.isActive) {
      return undefined;
    }
    if (pipelineResult.status === 'fulfilled') {
      this.setPipeline(pipelineResult.value);
    }
    this.setState(this.runsStateFrom(runsResult));
    return pipelineResult.status === 'rejected' ? describeApiError(pipelineResult.reason, 'Could not reload the pipeline.') : undefined;
  };

  /** The Reload button: reloads and reports a failure in the tab. */
  public reloadPipeline = async (): Promise<void> => {
    this.setState({ isRefreshing: true });
    const reloadError = await this.refreshPipeline();
    if (this.isActive) {
      this.setState({ isRefreshing: false });
    }
    if (reloadError) {
      this.setActionMessage('error', reloadError, undefined);
    }
  };

  public runNow = () =>
    this.runAction('run', async (thingId) => {
      const { job_name } = await inferencePipelinesService.startRun(thingId);
      await this.loadRuns();
      return `Run started as job ${job_name}.`;
    }, 'Could not start the run.');

  public togglePause = () => {
    const nextStatus: InferencePipelineStatus = this.currentStatus() === 'active' ? 'paused' : 'active';
    return this.runAction(nextStatus === 'paused' ? 'pause' : 'resume', async (thingId) => {
      // The API answers with the updated Thing Description, so there is nothing to ask for again
      const updated = await inferencePipelinesService.updateStatus(thingId, nextStatus);
      if (this.isActive) {
        this.setPipeline(updated);
      }
      return nextStatus === 'paused' ? 'Pipeline paused: no more scheduled runs.' : 'Pipeline resumed.';
    }, 'Could not change the pipeline status.');
  };

  protected override listRoute(): string {
    return mlUrls.pipelinesList();
  }

  public deletePipeline = () =>
    this.runAction('delete', async (thingId) => {
      await inferencePipelinesService.deletePipeline(thingId);
      // In place of the deleted pipeline's page, so going back does not lead to a page that no longer exists
      locationService.replace(this.listRoute());
      return 'Pipeline deleted.';
    }, 'Could not delete the pipeline.');

  public clearActionMessage = () => this.setState({ actionMessage: undefined });

  private currentStatus(): InferencePipelineStatus {
    return pipelineFromThing(this.state.thing).status;
  }

  /**
   * Runs a control action, keeping the result in the tab. Pausing and resuming can fail after the change was
   * made (Grafana gives up after 30 s), so after any failure the real state is read back: the error stays.
   */
  private async runAction(action: PipelineAction, perform: (thingId: string) => Promise<string>, failureMessage: string): Promise<void> {
    this.setState({ runningAction: action, actionMessage: undefined });
    let failed = false;
    try {
      const successMessage = await perform(this.state.thingId);
      this.setActionMessage('success', successMessage, action);
    } catch (error) {
      failed = true;
      this.setActionMessage('error', describeApiError(error, failureMessage), action);
    }
    if (failed && this.isActive) {
      await this.refreshPipeline();
    }
    if (this.isActive) {
      this.setState({ runningAction: undefined });
    }
  }

  private setActionMessage(severity: PipelineActionMessage['severity'], text: string, action: PipelineAction | undefined) {
    if (this.isActive) {
      this.setState({ actionMessage: { severity, text, action } });
    }
  }

  /** Shows a Thing Description answered by the API, with the configuration properties as their `const`. */
  private setPipeline(thing: WoTThing) {
    this.setState({ thing, thingState: buildPipelineThingState(thing, new Date().toISOString(), this.state.thingState) });
  }

  private async loadRuns(): Promise<void> {
    const [runsResult] = await Promise.allSettled([inferencePipelinesService.getRuns(this.state.thingId)]);
    if (this.isActive) {
      this.setState(this.runsStateFrom(runsResult));
    }
  }

  private runsStateFrom(result: PromiseSettledResult<PipelineExecution[]>): Partial<PipelineDetailsSceneState> {
    return result.status === 'fulfilled'
      ? { executions: Array.isArray(result.value) ? result.value : [], executionsError: undefined }
      : { executionsError: describeApiError(result.reason, 'Could not load the executions.') };
  }
}
