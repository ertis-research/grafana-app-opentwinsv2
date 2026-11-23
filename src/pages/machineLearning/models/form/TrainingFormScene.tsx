import React from 'react';
import { AppEvents } from '@grafana/data';
import { getAppEvents, locationService } from '@grafana/runtime';
import { createFormPage, FormInputMode } from 'components/forms';
import { SceneMode, ThingFormScene, ThingFormSceneState } from 'pages/things/form/ThingFormScene';
import { describeApiError } from 'services/baseClient';
import { mlService } from 'services/mlServices';
import { ROUTES } from 'app-constants';
import { prefixRoute } from 'utils/utils.routing';
import { buildLudwigConfig, trainingFormIssue, TrainingFormFields, trainingJsonIssue } from './trainingPayload';
import { TrainingFormTab } from './TrainingFormTab';

/** What the training form keeps in the scene `jsonForm`; the Ludwig configuration text lives in `jsonString`. */
export interface TrainingFormDraft {
  inputMode: FormInputMode;
  fields: TrainingFormFields;
}

/** Why the training cannot be started yet, or null; shared by the disabled button and the submit. */
export function trainingSubmitIssue(state: ThingFormSceneState): string | null {
  const draft = state.jsonForm as Partial<TrainingFormDraft>;
  if (!draft.fields) {
    return 'The form is still loading.';
  }
  return draft.inputMode === 'json' ? trainingJsonIssue(draft.fields, state.jsonString) : trainingFormIssue(draft.fields);
}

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
    renderForm: (model) => <TrainingFormTab model={model} />,
  });

  public constructor() {
    super(SceneMode.Create);
  }

  public override handleSaveClick = async () => {
    const issue = trainingSubmitIssue(this.state);
    if (issue) {
      this.setState({ error: issue });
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

    this.setState({ isSubmitting: true, error: null });
    try {
      const experimentName = fields.modelName.trim();
      await mlService.createExperiment(request);
      getAppEvents().publish({
        type: AppEvents.alertSuccess.name,
        payload: ['Training started', `${experimentName} is training. Its progress is shown in Models.`],
      });
      locationService.push(prefixRoute(`${ROUTES.Models}/${encodeURIComponent(experimentName)}`));
    } catch (error) {
      this.setState({ error: describeApiError(error, 'Could not start the training.') });
    } finally {
      this.setState({ isSubmitting: false });
    }
  };
}
