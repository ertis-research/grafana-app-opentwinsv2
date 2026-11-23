import React from 'react';
import { AppEvents } from '@grafana/data';
import { getAppEvents, locationService } from '@grafana/runtime';
import { Button } from '@grafana/ui';
import { ThingListScene } from 'pages/things/list/ThingsListScene';
import { ThingListSceneRenderer } from 'pages/things/list/ThingsListRenderer';
import { inferencePipelinesService } from 'services/inferencePipelinesService';
import { describeApiError } from 'services/baseClient';
import { buildDefaultPipelineThing, mlUrls, parsePipelineId } from '../pipelineThing';

const PipelinesListRenderer = ThingListSceneRenderer('Pipeline', false, {
  showConnectionsFilter: false,
  extraHeaderActions: () => (
    <Button variant="secondary" icon="brain" onClick={() => locationService.push(mlUrls.models())}>
      Manage models
    </Button>
  ),
});

/** Inference pipelines (Machine Learning Things) shown with the same cards as Things and Connections. */
export class PipelinesListScene extends ThingListScene {
  public static override Component = PipelinesListRenderer;

  private _pipelinesAbortController: AbortController | null = null;

  public constructor() {
    super();
    this.addActivationHandler(() => () => this._pipelinesAbortController?.abort());
  }

  /** Requests only the visible page; the backend pages by name search and returns the totals of the matches. */
  public override fetchThings = (pageToFetch: number, searchQuery: string) => {
    this._pipelinesAbortController?.abort();
    const abortController = new AbortController();
    this._pipelinesAbortController = abortController;

    inferencePipelinesService
      .listAutomations(
        { page: pageToFetch, pageSize: this.state.pageSize, search: searchQuery || undefined },
        abortController.signal
      )
      .then((result) => {
        if (!this.isActive || abortController.signal.aborted) {
          return;
        }
        // An out-of-range page (e.g. the last pipeline of the last page was deleted) comes back empty:
        // go to the last page that exists instead of showing an empty list
        if (result.items.length === 0 && pageToFetch > 1 && result.totalPages > 0 && pageToFetch > result.totalPages) {
          this.fetchThings(result.totalPages, searchQuery);
          return;
        }
        this.setState({
          things: result.items.map(buildDefaultPipelineThing),
          currentPage: result.items.length === 0 ? 1 : result.currentPage,
          totalPages: Math.max(1, result.totalPages),
          totalCount: result.totalCount,
        });
      })
      .catch((error) => {
        if (error?.name === 'AbortError' || error?.name === 'CanceledError') {
          return;
        }
        getAppEvents().publish({
          type: AppEvents.alertError.name,
          payload: ['Fetch Error', describeApiError(error, 'Could not load the inference pipelines.')],
        });
      });
  };

  // The connections filter and bulk selection do not apply to pipelines
  public override setShowConnectionInput = (_input: boolean) => {};
  public override toggleSelectAll = () => {};
  public override openBulkDeleteModal = () => {};

  public override handleCreate = () => locationService.push(mlUrls.newPipeline());

  public override handleView = (thingId: string) => {
    const pipelineId = parsePipelineId(thingId);
    if (pipelineId !== null) {
      locationService.push(mlUrls.pipelineDetails(pipelineId));
    }
  };

  public override handleCardClick = (_event: React.MouseEvent, thingId: string) => this.handleView(thingId);

  public override confirmDelete = async () => {
    const { thingsToDelete, currentPage, activeSearch } = this.state;
    const appEvents = getAppEvents();
    const pipelineIds = thingsToDelete.map(parsePipelineId).filter((id): id is number => id !== null);
    try {
      await Promise.all(pipelineIds.map((id) => inferencePipelinesService.deleteAutomation(id)));
      appEvents.publish({
        type: AppEvents.alertSuccess.name,
        payload: ['Success', `${pipelineIds.length} pipeline(s) deleted successfully.`],
      });
    } catch (error) {
      appEvents.publish({
        type: AppEvents.alertError.name,
        payload: ['Delete Error', describeApiError(error, 'Failed to delete the pipeline.')],
      });
    } finally {
      this.setState({ isDeleteModalOpen: false, thingsToDelete: [] });
      this.fetchThings(currentPage, activeSearch);
    }
  };
}
