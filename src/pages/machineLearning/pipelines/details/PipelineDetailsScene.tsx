import React from 'react';
import { SceneComponentProps } from '@grafana/scenes';
import { locationService } from '@grafana/runtime';
import { ThingDetailsScene, ThingDetailsSceneState } from 'pages/things/details/ThingDetailsScene';
import { ThingDetailsSceneRenderer } from 'pages/things/details/ThingDetailsRenderer';
import { WoTThing } from 'types/wot.types';
import { describeApiError } from 'services/baseClient';
import {
  InferencePipeline,
  inferencePipelinesService,
  PipelineExecution,
} from 'services/inferencePipelinesService';
import { buildDefaultPipelineThing, buildPipelineThingState, mlUrls, parsePipelineId, pipelineThingId } from '../pipelineThing';
import { PipelineTabsManager } from './PipelineTabs';

/** Outcome of the last control action (run, pause, resume, delete), shown inside the pipeline tab. */
export interface PipelineActionMessage {
  severity: 'success' | 'error';
  text: string;
}

export interface PipelineDetailsSceneState extends ThingDetailsSceneState {
  pipelineId: number | null;
  pipeline: InferencePipeline | null;
  executions: PipelineExecution[];
  /** The executions are read from Kubernetes separately: the pipeline is still shown when they fail. */
  executionsError?: string;
  isActionRunning: boolean;
  actionMessage?: PipelineActionMessage;
}

/** Details of an inference pipeline: the Thing tabs (read-only) plus its schedule, mappings and runs. */
export class PipelineDetailsScene extends ThingDetailsScene<PipelineDetailsSceneState> {
  static override tabManager = new PipelineTabsManager();
  static override tabs = this.tabManager.getTabs();
  // `any` as in connections: the renderer is typed with the base scene, whose Component type differs
  static override Component = ({ model }: SceneComponentProps<any>) => (
    <ThingDetailsSceneRenderer model={model} tabs={this.tabs} />
  );

  /** @param pipelineIdParam numeric backend id, as it appears in the page URL. */
  public constructor(pipelineIdParam: string) {
    const pipelineId = parsePipelineId(pipelineIdParam);
    super(pipelineId === null ? pipelineIdParam : pipelineThingId(pipelineId), {
      pipelineId,
      pipeline: null,
      executions: [],
      isActionRunning: false,
      activeTab: 'pipeline',
    });
  }

  public override async _fetchThingData(): Promise<void> {
    const { pipelineId } = this.state;
    if (pipelineId === null) {
      this.setState({ thing: null, isLoading: false });
      return;
    }
    this._abortController?.abort();
    this._abortController = new AbortController();
    const { signal } = this._abortController;
    this.setState({ isLoading: true });

    const [pipelineResult, executionsResult] = await Promise.allSettled([
      inferencePipelinesService.getAutomation(pipelineId, signal),
      inferencePipelinesService.getExecutions(pipelineId, signal),
    ]);
    if (!this.isActive || signal.aborted) {
      return;
    }
    if (pipelineResult.status === 'rejected') {
      console.error('Error loading the inference pipeline:', pipelineResult.reason);
      this.setState({ thing: null, pipeline: null, isLoading: false });
      return;
    }
    this.setState({
      ...this.pipelineStateFrom(pipelineResult.value),
      ...this.executionsStateFrom(executionsResult),
      isLoading: false,
    });
  }

  protected override async fetchThingDescription(): Promise<WoTThing> {
    const pipeline = await inferencePipelinesService.getAutomation(this.requirePipelineId());
    return buildDefaultPipelineThing(pipeline);
  }

  /** Reloads the pipeline and its executions without the full-page spinner, keeping the active tab. */
  public refreshPipeline = async (): Promise<void> => {
    const pipelineId = this.requirePipelineId();
    const [pipelineResult, executionsResult] = await Promise.allSettled([
      inferencePipelinesService.getAutomation(pipelineId),
      inferencePipelinesService.getExecutions(pipelineId),
    ]);
    if (!this.isActive) {
      return;
    }
    if (pipelineResult.status === 'fulfilled') {
      this.setState(this.pipelineStateFrom(pipelineResult.value));
    } else {
      this.setActionMessage('error', describeApiError(pipelineResult.reason, 'Could not reload the pipeline.'));
    }
    this.setState(this.executionsStateFrom(executionsResult));
  };

  public runNow = () =>
    this.runAction(async (pipelineId) => {
      const { job_name } = await inferencePipelinesService.triggerAutomation(pipelineId);
      await this.refreshPipeline();
      return `Run started as job ${job_name}.`;
    }, 'Could not start the run.');

  public togglePause = () =>
    this.runAction(async (pipelineId) => {
      const nextStatus = this.state.pipeline?.status === 'active' ? 'paused' : 'active';
      await inferencePipelinesService.updateStatus(pipelineId, nextStatus);
      await this.refreshPipeline();
      return nextStatus === 'paused' ? 'Pipeline paused: no more scheduled runs.' : 'Pipeline resumed.';
    }, 'Could not change the pipeline status.');

  public deletePipeline = () =>
    this.runAction(async (pipelineId) => {
      await inferencePipelinesService.deleteAutomation(pipelineId);
      locationService.push(mlUrls.pipelinesList());
      return 'Pipeline deleted.';
    }, 'Could not delete the pipeline.');

  public clearActionMessage = () => this.setState({ actionMessage: undefined });

  private async runAction(action: (pipelineId: number) => Promise<string>, failureMessage: string): Promise<void> {
    this.setState({ isActionRunning: true, actionMessage: undefined });
    try {
      const successMessage = await action(this.requirePipelineId());
      this.setActionMessage('success', successMessage);
    } catch (error) {
      this.setActionMessage('error', describeApiError(error, failureMessage));
    } finally {
      if (this.isActive) {
        this.setState({ isActionRunning: false });
      }
    }
  }

  private setActionMessage(severity: PipelineActionMessage['severity'], text: string) {
    if (this.isActive) {
      this.setState({ actionMessage: { severity, text } });
    }
  }

  private requirePipelineId(): number {
    const { pipelineId } = this.state;
    if (pipelineId === null) {
      throw new Error(`"${this.state.thingId}" is not a valid pipeline id.`);
    }
    return pipelineId;
  }

  private pipelineStateFrom(pipeline: InferencePipeline): Partial<PipelineDetailsSceneState> {
    return {
      pipeline,
      thing: buildDefaultPipelineThing(pipeline),
      thingState: buildPipelineThingState(pipeline, new Date().toISOString()),
    };
  }

  private executionsStateFrom(result: PromiseSettledResult<PipelineExecution[]>): Partial<PipelineDetailsSceneState> {
    return result.status === 'fulfilled'
      ? { executions: result.value ?? [], executionsError: undefined }
      : { executionsError: describeApiError(result.reason, 'Could not load the executions.') };
  }
}
