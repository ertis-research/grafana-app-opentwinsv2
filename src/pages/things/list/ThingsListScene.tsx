import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from 'app-constants';
import React from 'react';
import { getAppEvents, locationService } from '@grafana/runtime';
import { AppEvents } from '@grafana/data';
import { thingService } from 'services/thingService';
import { describeApiError } from 'services/baseClient';
import { WoTThing } from 'types/wot.types';
import { SceneObjectBase, SceneObjectState } from '@grafana/scenes';
import { isPipelineThing, mlUrls } from 'pages/machineLearning/pipelines/pipelineThing';
import { ThingListSceneRenderer } from './ThingsListRenderer';
import { deleteThingOrPipeline, isPipelineToDelete } from './deleteThings';
import type { ConnectionRunStatus } from 'pages/connections/connectionStatus';

const CONNECTION_THING_TYPE = 'Connection';
const CONNECTION_ID_PREFIX = 'urn:connections:';

/** Whether a Thing is a Connection: it has the Connection type or lives under the connections id prefix. */
const isConnectionThing = (thing: Pick<WoTThing, 'id' | '@type'>): boolean => {
  const type = thing['@type'];
  const hasConnectionType = Array.isArray(type) ? type.includes(CONNECTION_THING_TYPE) : type === CONNECTION_THING_TYPE;
  return hasConnectionType || (typeof thing.id === 'string' && thing.id.startsWith(CONNECTION_ID_PREFIX));
};

/**
 * Whether a Thing is a Resource Thing (a Connection or an Inference Pipeline). Each resource kind is checked
 * on its own; the list hides them client-side because the backend type filter is not used for now.
 */
const isResourceThing = (thing: WoTThing): boolean => isConnectionThing(thing) || isPipelineThing(thing);

/** Approximate number of cards per page; the real page size is rounded up to whole grid rows. */
const TARGET_PAGE_SIZE = 48;
const REPAGINATE_DEBOUNCE_MS = 250;

export interface ThingListSceneState extends SceneObjectState {
  things: WoTThing[];
  searchInput: string;
  showResourceThings: boolean;
  activeSearch: string;
  /** Columns currently rendered by the cards grid; null until the grid has been measured. */
  gridColumns: number | null;
  pageSize: number;
  currentPage: number;
  totalPages: number;
  totalCount: number;
  isSelectionMode: boolean;
  selectedThings: Set<string>;
  lastSelectedIndex: number | null;
  isDeleteModalOpen: boolean;
  /** Things pending deletion; the title is resolved when the modal opens so the confirmation can name them. */
  thingsToDelete: Array<{ id: string; title: string }>;
  /** True while a confirmed deletion is running; blocks double submission. */
  isDeleting: boolean;
  /**
   * Run status of each card by Thing id, for lists whose API does not return it and that look it up per card
   * (connections). Empty for the other lists; 'loading' while the answer is pending.
   */
  connectionStatuses: Record<string, ConnectionRunStatus | 'loading'>;
}

export class ThingListScene extends SceneObjectBase<ThingListSceneState> {
  // Enlazamos el renderer a este modelo
  public static Component = ThingListSceneRenderer("Thing", true);

  private _abortController: AbortController | null = null;
  private _searchTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private _repaginateTimeoutId: ReturnType<typeof setTimeout> | null = null;

  public constructor() {
    super({
      things: [],
      searchInput: '',
      showResourceThings: false,
      activeSearch: '',
      gridColumns: null,
      pageSize: TARGET_PAGE_SIZE,
      currentPage: 1,
      totalPages: 1,
      totalCount: 0,
      isSelectionMode: false,
      selectedThings: new Set(),
      lastSelectedIndex: null,
      isDeleteModalOpen: false,
      thingsToDelete: [],
      isDeleting: false,
      connectionStatuses: {},
    });

    this.addActivationHandler(() => {
      // On first activation the page size is unknown until the grid is measured, so setGridColumns does the first fetch
      if (this.state.gridColumns !== null) {
        this.fetchThings(this.state.currentPage, this.state.activeSearch, this.state.showResourceThings);
      }
      return () => {
        if (this._searchTimeoutId) {
          clearTimeout(this._searchTimeoutId);
        }
        if (this._repaginateTimeoutId) {
          clearTimeout(this._repaginateTimeoutId);
        }
      };
    });
  }

  /**
   * Adapts the page size to the number of grid columns so every page (except the last) ends in a full row.
   * Called by the renderer whenever the grid is resized.
   */
  public setGridColumns = (columns: number) => {
    const { gridColumns, pageSize, currentPage, activeSearch, showResourceThings } = this.state;
    if (columns === gridColumns) { return; }

    const isFirstMeasurement = gridColumns === null;
    const newPageSize = columns * Math.ceil(TARGET_PAGE_SIZE / columns);

    if (newPageSize === pageSize && !isFirstMeasurement) {
      this.setState({ gridColumns: columns });
      return;
    }

    // Keep the first card of the current page visible after repaginating
    const newPage = Math.floor(((currentPage - 1) * pageSize) / newPageSize) + 1;
    this.setState({ gridColumns: columns, pageSize: newPageSize, currentPage: newPage, lastSelectedIndex: null });

    if (this._repaginateTimeoutId) {
      clearTimeout(this._repaginateTimeoutId);
    }
    if (isFirstMeasurement) {
      this.fetchThings(newPage, activeSearch, showResourceThings);
      return;
    }
    // Debounced so dragging the window edge does not fire a request per column change
    this._repaginateTimeoutId = setTimeout(() => {
      this.fetchThings(this.state.currentPage, this.state.activeSearch, this.state.showResourceThings);
    }, REPAGINATE_DEBOUNCE_MS);
  };

  // --- DATA FETCHING ---
  public fetchThings = (pageToFetch: number, searchQuery: string, showResourceThings: boolean) => {
    const appEvents = getAppEvents();

    if (this._abortController) {
      this._abortController.abort();
    }

    this._abortController = new AbortController();

    // The backend type filter is deliberately not used (showConnections: true means no filtering): it only knows
    // about Connections and will be fixed in the backend later. Resource Things are hidden client-side instead.
    thingService.getThings({ page: pageToFetch, pageSize: this.state.pageSize, search: searchQuery, showConnections: true }, this._abortController.signal)
      .then((data) => {
        if (!this.isActive) { return; }
        // Filtering happens after pagination, so a page may show fewer items than pageSize (and the counts
        // still include the hidden ones) when Resource Things are hidden.
        const items = data.items || [];
        this.setState({
          things: showResourceThings ? items : items.filter((thing) => !isResourceThing(thing)),
          totalPages: data.totalPages || 1,
          totalCount: data.totalCount || 0,
        });
      })
      .catch((error) => {
        if (error.name === 'AbortError' || error.name === 'CanceledError') {
          console.log('Request aborted');
          return;
        }

        console.error('Failed to fetch things:', error);
        appEvents.publish({
          type: AppEvents.alertError.name,
          payload: ['Fetch Error', 'Could not load Things.'],
        });
      });
  }

  public setSearchInput =(input: string) => {
    this.setState({ searchInput: input });

    if (this._searchTimeoutId) {
      clearTimeout(this._searchTimeoutId);
    }

    this._searchTimeoutId = setTimeout(() => {
      if (this.state.activeSearch !== input) {
        this.setState({
          activeSearch: input,
          currentPage: 1,
          selectedThings: new Set(),
          lastSelectedIndex: null,
          isSelectionMode: false,
        });
        this.fetchThings(1, input, this.state.showResourceThings);
      }
    }, 400);
  };

  public setShowResourceThings = (input: boolean) => {
     const { currentPage, activeSearch, showResourceThings } = this.state;
     if(showResourceThings === input)
        {return;}
    this.setState({showResourceThings : input });
    this.fetchThings(currentPage, activeSearch, input)
  }

  // --- NAVIGATION ---
  public handleCreate = () => locationService.push(`things/new`);
  public handleView = (id: string, isConnection: boolean, isPipeline = false) => {
    if (isPipeline) {
      // Inference pipelines have their own page, with their schedule, inputs and runs
      locationService.push(mlUrls.pipelineDetails(id));
    } else if (isConnection) {
      locationService.push(prefixRoute(`${ROUTES.Connections}/${encodeURIComponent(id)}`));
    } else {
      locationService.push(`things/${encodeURIComponent(id)}`);
    }
  };

  public handleNextPage = () => {
    const { currentPage, totalPages, activeSearch, showResourceThings } = this.state;
    if (currentPage < totalPages) {
      const next = currentPage + 1;
      this.setState({ currentPage: next });
      this.fetchThings(next, activeSearch, showResourceThings);
    }
  };

  public handlePrevPage = () => {
    const { currentPage, activeSearch, showResourceThings } = this.state;
    if (currentPage > 1) {
      const prev = currentPage - 1;
      this.setState({ currentPage: prev });
      this.fetchThings(prev, activeSearch, showResourceThings);
    }
  };

  // --- SELECTION LOGIC ---
  public toggleSelectionMode = () => {
    this.setState({
      isSelectionMode: !this.state.isSelectionMode,
      selectedThings: new Set(),
      lastSelectedIndex: null,
    });
  };

  public toggleSelectAll = () => {
    const { things, selectedThings } = this.state;
    const isAllSelected = things.length > 0 && selectedThings.size === things.length;

    if (isAllSelected) {
      this.setState({ selectedThings: new Set() }); // Clear selection
    } else {
      this.setState({ selectedThings: new Set(things.map((t) => t.id)) }); // Select all current items
    }
  };

  public handleCardClick = (e: React.MouseEvent, id: string, index: number) => {
    const { isSelectionMode, selectedThings, lastSelectedIndex, things } = this.state;
    // If not in selection mode, left click redirects to view
    if (!isSelectionMode) {
      const type = things[index]['@type'];
      this.handleView(id, type !== undefined && (Array.isArray(type) ? type.includes("Connection") : type === "Connection"), isPipelineThing(things[index]));
      return;
    }

    // If in selection mode, handle selection (including Shift+Click for zones)
    const newSelection = new Set(selectedThings);

    if (e.shiftKey && lastSelectedIndex !== null) {
      // Range selection (Zone)
      const start = Math.min(lastSelectedIndex, index);
      const end = Math.max(lastSelectedIndex, index);

      for (let i = start; i <= end; i++) {
        newSelection.add(things[i].id);
      }
    } else {
      // Single item toggle
      if (newSelection.has(id)) {
        newSelection.delete(id);
      } else {
        newSelection.add(id);
      }
      this.setState({ lastSelectedIndex: index });
    }

    this.setState({ selectedThings: newSelection });
  };

  // --- DELETION LOGIC ---
  /** Pairs each id with its title (falling back to the id) so the confirmation can name what is deleted. */
  private resolveDeletionTargets = (ids: string[]): Array<{ id: string; title: string }> =>
    ids.map((id) => ({ id, title: this.state.things.find((thing) => thing.id === id)?.title || id }));

  public openSingleDeleteModal = (e: React.MouseEvent, id: string) => {
    e.stopPropagation(); // Prevents card click
    this.setState({
      thingsToDelete: this.resolveDeletionTargets([id]),
      isDeleteModalOpen: true,
    });
  };

  public openBulkDeleteModal = () => {
    this.setState({
      thingsToDelete: this.resolveDeletionTargets(Array.from(this.state.selectedThings)),
      isDeleteModalOpen: true,
    });
  };

  public closeDeleteModal = () => {
    // The modal stays open while deleting so the outcome is not lost
    if (this.state.isDeleting) { return; }
    this.setState({ isDeleteModalOpen: false });
  };

  public confirmDelete = async () => {
    const { thingsToDelete, things, currentPage, activeSearch, showResourceThings, isDeleting } = this.state;
    if (isDeleting) { return; }
    this.setState({ isDeleting: true });
    const appEvents = getAppEvents();

    // Every deletion is attempted, so one failure does not leave the rest of the selection untouched
    const results = await Promise.allSettled(
      thingsToDelete.map(({ id }) => deleteThingOrPipeline(id, isPipelineToDelete(id, things)))
    );
    const failedIds = thingsToDelete.filter((_, index) => results[index].status === 'rejected').map(({ id }) => id);
    const deletedCount = thingsToDelete.length - failedIds.length;

    if (deletedCount > 0) {
      appEvents.publish({
        type: AppEvents.alertSuccess.name,
        payload: ['Success', `${deletedCount} item(s) deleted successfully.`],
      });
    }
    if (failedIds.length > 0) {
      const firstFailure = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
      console.error(firstFailure?.reason);
      appEvents.publish({
        type: AppEvents.alertError.name,
        payload: ['Delete Error', `Failed to delete ${failedIds.length} of ${thingsToDelete.length}: ${describeApiError(firstFailure?.reason, 'unknown error')}`],
      });
    }

    // What failed stays selected, so the user can try again
    this.setState({
      selectedThings: new Set(failedIds),
      isSelectionMode: failedIds.length > 0 ? this.state.isSelectionMode : false,
      isDeleteModalOpen: false,
      thingsToDelete: [],
      isDeleting: false,
    });
    this.fetchThings(currentPage, activeSearch, showResourceThings);
  };
}
