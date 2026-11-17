import { locationService } from '@grafana/runtime';
import { createFormPage } from 'components/forms';
import { SceneMode, ThingFormScene } from 'pages/things/form/ThingFormScene';
import { describeApiError } from 'services/baseClient';
import { AutomationCreate, inferencePipelinesService } from 'services/inferencePipelinesService';
import { mlUrls } from '../pipelineThing';
import { PipelineFormTab } from './PipelineFormTab';
import { buildPipelinePayload, isPipelineFormComplete, PipelineFormFields } from './pipelinePayload';
import React from 'react';

/**
 * Creation form of inference pipelines. It reuses the Thing form scene, but submits the pipeline
 * configuration to the inference pipelines service instead of a Thing Description.
 */
export class PipelineFormScene extends ThingFormScene {
  public static override Component = createFormPage<ThingFormScene>({
    entityName: 'Pipeline',
    subtitle: 'Run a deployed model on Thing properties on a schedule and publish its predictions to Kafka.',
    maxWidth: 1200,
    framed: false,
    showCancel: false,
    // The preview explains what is missing while the button is disabled
    isSubmitDisabled: (state) => !isPipelineFormComplete(state.jsonForm as PipelineFormFields),
    renderForm: (model) => <PipelineFormTab model={model} />,
  });

  private isSubmitting = false;

  public constructor() {
    super(SceneMode.Create);
  }

  public override handleSaveClick = async () => {
    if (this.isSubmitting) {
      return;
    }
    let payload: AutomationCreate;
    try {
      payload = buildPipelinePayload(this.state.jsonForm as PipelineFormFields);
    } catch (validationError) {
      this.setState({ error: String((validationError as Error).message) });
      return;
    }

    this.isSubmitting = true;
    this.setState({ error: null });
    try {
      const createdPipeline = await inferencePipelinesService.createAutomation(payload);
      locationService.push(mlUrls.pipelineDetails(createdPipeline.id));
    } catch (error) {
      this.setState({ error: describeApiError(error, 'Could not create the pipeline.') });
    } finally {
      this.isSubmitting = false;
    }
  };
}
