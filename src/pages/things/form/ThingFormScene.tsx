import React from 'react';
import { locationService } from '@grafana/runtime';
import { SceneObjectBase, SceneObjectState } from '@grafana/scenes';
import { ROUTES } from 'app-constants';
import { prefixRoute } from 'utils/utils.routing';
import { navigateBack } from 'utils/utils.navigation';
import { createFormPage, FormInputMode } from 'components/forms';
import { thingService } from 'services/thingService';
import { describeApiError } from 'services/baseClient';
import { WoTThing } from 'types/wot.types';
import { buildThingDescription, thingFormIssue, ThingFormFields, thingJsonIssue } from './thingPayload';
import { ThingFormTab } from './ThingFormTab';

export interface ThingFormSceneState extends SceneObjectState {
  mode: SceneMode;
  thingId?: string;
  /** Document written in the JSON editor. */
  jsonString: string;
  /** Values of the guided form, as each form defines them (see the subclasses). */
  jsonForm: Record<string, any>;
  error: string | null;
  isLoading: boolean;
  /** True while the save/create request is in flight. */
  isSubmitting?: boolean;
}

export enum SceneMode {
  Create = 'create',
  Edit = 'edit',
}

/** What the Thing form keeps in the scene `jsonForm`; the JSON text lives in `jsonString`. */
export interface ThingFormDraft {
  inputMode: FormInputMode;
  fields: ThingFormFields;
}

/** Why the Thing cannot be created yet, or null; shared by the disabled Create button and the submit. */
export function thingSubmitIssue(state: ThingFormSceneState): string | null {
  const draft = state.jsonForm as Partial<ThingFormDraft>;
  if (!draft.fields) {
    return 'The form is still loading.';
  }
  return draft.inputMode === 'json' ? thingJsonIssue(state.jsonString) : thingFormIssue(draft.fields);
}

/**
 * Creation form of Things: a guided form for the W3C WoT Thing Description and its OpenTwins
 * extensions (otv2), or the whole TD written as JSON. It is also the base of the connection and
 * inference pipeline forms, which define their own fields and submission.
 */
export class ThingFormScene<TState extends ThingFormSceneState = ThingFormSceneState> extends SceneObjectBase<TState> {
  public static Component = createFormPage<ThingFormScene>({
    entityName: 'Thing',
    subtitle: 'Describe a Thing with its W3C WoT Thing Description and the OpenTwins extensions that drive its behaviour.',
    maxWidth: 1200,
    framed: false,
    showCancel: false,
    // The preview (or the JSON editor) explains what is missing while the button is disabled
    isSubmitDisabled: (state) => thingSubmitIssue(state) !== null,
    renderForm: (model) => <ThingFormTab model={model} />,
  });

  public constructor(mode: SceneMode, thingId?: string) {
    super({
      mode,
      thingId,
      jsonString: '',
      jsonForm: {},
      error: null,
      isLoading: mode === SceneMode.Edit,
    } as TState);

    this.addActivationHandler(() => {
      this.loadInitialData();
    });
  }

  /**
   * In edit mode, loads the current Thing Description into the JSON editor. Runs on every activation, and the
   * forms of other kinds of Things (e.g. inference pipelines) replace it with their own loading.
   */
  protected loadInitialData = () => {
    const { mode, thingId } = this.state;
    if (mode !== SceneMode.Edit || !thingId) {
      return;
    }
    this.setState({ isLoading: true } as Partial<TState>);
    thingService
      .getThingById(thingId)
      .then((data) => {
        if (this.isActive && data) {
          this.setState({ jsonString: JSON.stringify(data, null, 2) } as Partial<TState>);
        }
      })
      .catch((error) => {
        if (this.isActive) {
          this.setState({ error: describeApiError(error, 'Could not load the Thing.') } as Partial<TState>);
        }
      })
      .finally(() => {
        if (this.isActive) {
          this.setState({ isLoading: false } as Partial<TState>);
        }
      });
  };

  /*
   * The form may have been opened from a link, a reload or a new tab, where a plain step back in the history leaves
   * the plugin (Grafana home or login). Saving goes to an explicit route, and going back falls back to one. The forms
   * of other kinds of Things override these routes, as their pages live elsewhere.
   */

  /** List of this kind of entity. */
  protected listRoute(): string {
    return prefixRoute(ROUTES.Things);
  }

  /** Details page of one entity; also where the form goes once the entity is created. */
  protected detailsRoute(thingId: string): string {
    return prefixRoute(`${ROUTES.Things}/${encodeURIComponent(thingId)}`);
  }

  /** Where the back button leads when there is no previous page of the plugin: the entity being edited, or the list. */
  protected backRoute(): string {
    const { mode, thingId } = this.state;
    return mode === SceneMode.Edit && thingId ? this.detailsRoute(thingId) : this.listRoute();
  }

  public handleBackToList = () => {
    navigateBack(this.backRoute());
  };

  /**
   * Shows the saved entity in place of the form, so going back from its details skips the form (already used) and
   * returns to where the user was before opening it.
   */
  protected showSavedEntity(thingId: string): void {
    locationService.replace(this.detailsRoute(thingId));
  }

  public setJsonString = (value: string) => {
    this.setState({ jsonString: value } as Partial<TState>);
  };

  /** Replaces the values of the guided form (each form keeps its own shape here). */
  public restartFormState = (formFields: Record<string, any>) => {
    this.setState({ jsonForm: formFields } as Partial<TState>);
  };

  public handleSaveClick = async () => {
    const issue = thingSubmitIssue(this.state);
    if (issue) {
      this.setState({ error: issue } as Partial<TState>);
      return;
    }
    if (this.state.isSubmitting) {
      return;
    }
    const draft = this.state.jsonForm as ThingFormDraft;
    const thing: WoTThing = draft.inputMode === 'json' ? JSON.parse(this.state.jsonString) : buildThingDescription(draft.fields);

    this.setState({ isSubmitting: true, error: null } as Partial<TState>);
    try {
      await thingService.postThing(thing);
      this.showSavedEntity(thing.id);
    } catch (error) {
      this.setState({ error: describeApiError(error, 'Could not create the Thing.') } as Partial<TState>);
    } finally {
      this.setState({ isSubmitting: false } as Partial<TState>);
    }
  };
}
