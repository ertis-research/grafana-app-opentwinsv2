import React from 'react';
import { AppEvents } from '@grafana/data';
import { getAppEvents, locationService } from '@grafana/runtime';
import { createFormPage, FormInputMode } from 'components/forms';
import { SceneMode, ThingFormScene, ThingFormSceneState } from 'pages/things/form/ThingFormScene';
import { mlService } from 'services/mlServices';
import { ROUTES } from 'app-constants';
import { prefixRoute } from 'utils/utils.routing';
import {
  buildLudwigConfig,
  classifyTrainingError,
  ModelNameCheck,
  modelNameIssue,
  trainingFormIssue,
  TrainingFormFields,
  trainingJsonIssue,
  TrainingSubmitError,
  versionFeaturesOf,
} from './trainingPayload';
import { TrainingFormTab } from './TrainingFormTab';

/** What the training form keeps in the scene `jsonForm`; the Ludwig configuration text lives in `jsonString`. */
export interface TrainingFormDraft {
  inputMode: FormInputMode;
  fields: TrainingFormFields;
}

/** State of the training form on top of the Thing form's. */
export interface TrainingFormSceneState extends ThingFormSceneState {
  /** Model the training adds a version to (from `?model=` in the URL); undefined creates a new model. */
  versionOf?: string;
  /** Last answer of kMLOps about the name written in the form; the form sets it, the submit rules read it. */
  nameCheck?: ModelNameCheck;
  /** Why the last submit failed, so the form can explain it and offer what to do; `error` has its text. */
  submitErrorKind?: TrainingSubmitError['kind'];
}

/** Why the training cannot be started yet, or null; shared by the disabled button and the submit. */
export function trainingSubmitIssue(state: ThingFormSceneState): string | null {
  const draft = state.jsonForm as Partial<TrainingFormDraft>;
  if (!draft.fields) {
    return 'The form is still loading.';
  }
  const { versionOf, nameCheck } = state as TrainingFormSceneState;
  // First, so a taken name is reported before the user fills the rest; it ignores empty or malformed names
  const nameIssue = modelNameIssue(draft.fields.modelName, versionOf, nameCheck);
  if (nameIssue) {
    return nameIssue;
  }
  const versionFeatures = versionFeaturesOf(versionOf, nameCheck);
  return draft.inputMode === 'json'
    ? trainingJsonIssue(draft.fields, state.jsonString, versionFeatures)
    : trainingFormIssue(draft.fields, versionFeatures);
}

/** Model named in the URL (`?model=`) when the form is opened to add a version to it. */
const readVersionOfFromUrl = (): string | undefined => {
  const model = locationService.getSearchObject().model;
  return typeof model === 'string' && model.trim() ? model.trim() : undefined;
};

/**
 * Form to train a Machine Learning model with kMLOps: a CSV and a Ludwig configuration, built from the
 * columns of the CSV or written as JSON. It reuses the Thing form scene, but submits to kMLOps.
 */
export class TrainingFormScene extends ThingFormScene {
  public static override Component = createFormPage<ThingFormScene>({
    entityName: 'Model',
    subtitle: 'Train a model from a CSV file: choose what to predict and from which columns. OpenTwins prepares and runs the training.',
    maxWidth: 1200,
    framed: false,
    showCancel: false,
    // The preview (or the JSON editor) explains what is missing while the button is disabled
    isSubmitDisabled: (state) => trainingSubmitIssue(state) !== null,
    getCreateTexts: (state) =>
      (state as TrainingFormSceneState).versionOf
        ? { title: 'New version', saveLabel: 'Train new version', savingLabel: 'Starting training…' }
        : { title: 'New model', saveLabel: 'Train model', savingLabel: 'Starting training…' },
    renderForm: (model) => <TrainingFormTab model={model as unknown as TrainingFormScene} />,
  });

  public constructor() {
    super(SceneMode.Create);
    this.setState({ versionOf: readVersionOfFromUrl() } as Partial<ThingFormSceneState>);

    // The page may keep this scene between visits, and going from ?model=X to ?model=Y (or to no model)
    // does not rebuild it, so the URL is read again whenever it is shown or its query changes
    this.addActivationHandler(() => {
      this.syncVersionOfFromUrl();
      const stopListening = locationService.getHistory().listen(() => this.syncVersionOfFromUrl());
      return stopListening;
    });
  }

  private syncVersionOfFromUrl() {
    // Leaving the form (e.g. to the model after submitting) must not reset it on the way out
    if (!locationService.getLocation().pathname.endsWith(`${ROUTES.Models}/new`)) {
      return;
    }
    const versionOf = readVersionOfFromUrl();
    if ((this.state as TrainingFormSceneState).versionOf !== versionOf) {
      this.setState({ versionOf, nameCheck: undefined } as Partial<ThingFormSceneState>);
    }
  }

  /** Back to the model a version is being added to, or to the list of models when training a new one. */
  protected override backRoute(): string {
    const { versionOf } = this.state as TrainingFormSceneState;
    return versionOf ? prefixRoute(`${ROUTES.Models}/${encodeURIComponent(versionOf)}`) : prefixRoute(ROUTES.Models);
  }

  /** Records the answer about the name written in the form; see {@link modelNameIssue}. */
  public setNameCheck = (nameCheck: ModelNameCheck | undefined) => {
    this.setState({ nameCheck } as Partial<ThingFormSceneState>);
  };

  public override handleSaveClick = async () => {
    const issue = trainingSubmitIssue(this.state);
    if (issue) {
      this.setState({ error: issue, submitErrorKind: undefined } as Partial<ThingFormSceneState>);
      return;
    }
    if (this.state.isSubmitting) {
      return;
    }
    const { inputMode, fields } = this.state.jsonForm as TrainingFormDraft;
    const config = inputMode === 'json' ? JSON.parse(this.state.jsonString) : buildLudwigConfig(fields);

    const request = new FormData();
    request.append('csv_file', fields.file!, fields.dataset!.fileName);
    request.append('config_json', JSON.stringify(config));
    // kMLOps only stores the model type; the Ludwig configuration decides the training
    request.append('model_type', typeof config.model_type === 'string' ? config.model_type : 'ecd');
    // One model is one experiment: a known name adds a new version (run) to that model
    request.append('experiment_name', fields.modelName.trim());
    request.append('model_name', fields.modelName.trim());
    request.append('dependencies', '[]');

    this.setState({ isSubmitting: true, error: null, submitErrorKind: undefined } as Partial<ThingFormSceneState>);
    try {
      const experimentName = fields.modelName.trim();
      await mlService.createExperiment(request);
      getAppEvents().publish({
        type: AppEvents.alertSuccess.name,
        payload: ['Training started', `${experimentName} is training. Its progress is shown in Models.`],
      });
      // In place of the form, so going back from the model skips the form already used
      locationService.replace(prefixRoute(`${ROUTES.Models}/${encodeURIComponent(experimentName)}`));
    } catch (error) {
      // The form keeps its state: the user fixes the problem (or waits) and submits again
      const failure = classifyTrainingError(error, 'Could not start the training.');
      this.setState({ error: failure.message, submitErrorKind: failure.kind } as Partial<ThingFormSceneState>);
    } finally {
      this.setState({ isSubmitting: false });
    }
  };
}
