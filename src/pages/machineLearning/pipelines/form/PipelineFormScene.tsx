import React from 'react';
import { locationService } from '@grafana/runtime';
import { createFormPage, FormInputMode } from 'components/forms';
import { SceneMode, ThingFormScene, ThingFormSceneState } from 'pages/things/form/ThingFormScene';
import { describeApiError } from 'services/baseClient';
import { inferencePipelinesService } from 'services/inferencePipelinesService';
import { WoTThing } from 'types/wot.types';
import { COPY_FROM_PARAM, mlUrls, pipelineIdFromRoute } from '../pipelineThing';
import { PipelineFormTab } from './PipelineFormTab';
import {
  buildPipelineRequest,
  pipelineContextOf,
  PipelineFormContext,
  PipelineFormFields,
  pipelineFieldsIssue,
  pipelineJsonIssue,
  readPipelineThing,
} from './pipelinePayload';

/** What the form tab keeps in the scene `jsonForm`; the JSON text lives in `jsonString`. */
export interface PipelineFormDraft {
  inputMode: FormInputMode;
  fields: PipelineFormFields;
}

export interface PipelineFormSceneState extends ThingFormSceneState {
  /** Pipeline being edited, or copied, as the API returned it. Null when creating from scratch. */
  loadedThing: WoTThing | null;
  /** True when the form was opened from "Duplicate" (`?copyFrom=`): the scene mode is still `create`. */
  isDuplicate: boolean;
  /** Values the form starts with once loaded. Null while loading and when the pipeline could not be loaded. */
  initialFields: PipelineFormFields | null;
  /** The pipeline to edit or copy could not be loaded or shown in the form: nothing can be saved. */
  loadFailed: boolean;
}

/** Where the form is used, from what the scene loaded. */
export const pipelineFormContext = (state: PipelineFormSceneState): PipelineFormContext =>
  pipelineContextOf(state.loadedThing, state.mode === SceneMode.Edit, state.isDuplicate);

/** Why the pipeline cannot be saved yet, or null; shared by the disabled Save button and the submit. */
export function pipelineSubmitIssue(state: PipelineFormSceneState): string | null {
  const draft = state.jsonForm as Partial<PipelineFormDraft>;
  if (state.loadFailed || state.isLoading) {
    return 'The pipeline is not loaded.';
  }
  if (!draft.fields) {
    return 'The form is still loading.';
  }
  const context = pipelineFormContext(state);
  return draft.inputMode === 'json' ? pipelineJsonIssue(state.jsonString, context) : pipelineFieldsIssue(draft.fields, context);
}

/** State of a form with nothing loaded; it is also what the scene goes back to when it is left (it is cached). */
const unloadedState = (mode: SceneMode): Partial<PipelineFormSceneState> => ({
  jsonString: '',
  jsonForm: {},
  error: null,
  isSubmitting: false,
  loadedThing: null,
  isDuplicate: false,
  initialFields: null,
  loadFailed: false,
  isLoading: mode === SceneMode.Edit,
});

/**
 * Form of inference pipelines: create, edit (`/:pipelineId/edit`) and duplicate (`/new?copyFrom=<id>`). It reuses
 * the Thing form scene, but sends the pipeline Thing Description to the inference pipelines service.
 */
export class PipelineFormScene extends ThingFormScene<PipelineFormSceneState> {
  public static override Component = createFormPage<ThingFormScene>({
    entityName: 'Pipeline',
    subtitle: 'Run a deployed model on Thing properties on a schedule and publish its predictions to Kafka.',
    maxWidth: 1200,
    framed: false,
    showCancel: false,
    getCreateTexts: (state) =>
      (state as PipelineFormSceneState).isDuplicate
        ? {
            title: 'Duplicate pipeline',
            subtitle: 'A copy of the pipeline with its own name. Change whatever should differ.',
            saveLabel: 'Create copy',
            savingLabel: 'Creating copy…',
          }
        : undefined,
    // The preview (or the JSON editor) explains what is missing while the button is disabled
    isSubmitDisabled: (state) => pipelineSubmitIssue(state as PipelineFormSceneState) !== null,
    renderForm: (model) => <PipelineFormTab model={model as unknown as PipelineFormScene} />,
  });

  /** Identifies the load in flight, so that a slow answer for a previous visit cannot overwrite a newer one. */
  private loadCounter = 0;

  /** @param thingId pipeline to edit (edit mode). Duplicating is told by the `copyFrom` URL param instead. */
  public constructor(mode: SceneMode = SceneMode.Create, thingId?: string) {
    super(mode, thingId);
    this.setState(unloadedState(mode));
    // The scene is cached between visits: leaving it forgets the pipeline, so the next visit never flashes the old one
    this.addActivationHandler(() => () => {
      this.loadCounter++;
      this.setState(unloadedState(mode));
    });
  }

  /** Loads the pipeline to edit, or to copy (read from the URL now, not when the scene was built). */
  protected override loadInitialData = () => {
    const { mode, thingId } = this.state;
    const copyFrom = locationService.getSearchObject()[COPY_FROM_PARAM];
    const isDuplicate = mode === SceneMode.Create && typeof copyFrom === 'string' && copyFrom !== '';
    const sourceId = mode === SceneMode.Edit ? thingId : isDuplicate ? pipelineIdFromRoute(copyFrom) : undefined;
    const loadId = ++this.loadCounter;
    if (!sourceId) {
      // An edit always names its pipeline; without one there is nothing that could be saved
      this.setState(
        mode === SceneMode.Edit
          ? { ...unloadedState(mode), isLoading: false, loadFailed: true, error: 'There is no pipeline to edit.' }
          : unloadedState(mode)
      );
      return;
    }

    this.setState({ ...unloadedState(mode), isLoading: true, isDuplicate });
    inferencePipelinesService
      .getPipeline(sourceId)
      .then((thing) => {
        if (!this.isActive || loadId !== this.loadCounter) {
          return;
        }
        const result = readPipelineThing(thing);
        if ('problem' in result) {
          this.setState({ loadFailed: true, error: `This pipeline cannot be shown in the form: ${result.problem}`, isLoading: false });
          return;
        }
        // A copy keeps everything (status and extra content too) but needs a name of its own
        const initialFields = isDuplicate ? { ...result.fields, name: '' } : result.fields;
        this.setState({ loadedThing: thing, initialFields, isLoading: false });
      })
      .catch((error) => {
        if (this.isActive && loadId === this.loadCounter) {
          this.setState({ loadFailed: true, error: describeApiError(error, 'Could not load the pipeline.'), isLoading: false });
        }
      });
  };

  protected override listRoute(): string {
    return mlUrls.pipelinesList();
  }

  protected override detailsRoute(thingId: string): string {
    return mlUrls.pipelineDetails(thingId);
  }

  public override handleSaveClick = async () => {
    if (this.state.isSubmitting) {
      return;
    }
    const issue = pipelineSubmitIssue(this.state);
    if (issue) {
      this.setState({ error: issue });
      return;
    }
    const context = pipelineFormContext(this.state);
    const draft = this.state.jsonForm as PipelineFormDraft;
    const thing = buildPipelineRequest({ inputMode: draft.inputMode, fields: draft.fields, jsonString: this.state.jsonString }, context);

    this.setState({ isSubmitting: true, error: null });
    try {
      const saved =
        context.mode === 'edit'
          ? await inferencePipelinesService.putPipeline(context.loaded.id, thing)
          : await inferencePipelinesService.createPipeline(thing);
      this.showSavedEntity(saved?.id ?? thing.id);
    } catch (error) {
      this.setState({
        error: describeApiError(error, context.mode === 'edit' ? 'Could not save the pipeline.' : 'Could not create the pipeline.'),
      });
    } finally {
      this.setState({ isSubmitting: false });
    }
  };
}
