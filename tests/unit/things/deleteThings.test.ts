import { deleteThingOrPipeline, isPipelineToDelete } from 'pages/things/list/deleteThings';
import { inferencePipelinesService } from 'services/inferencePipelinesService';
import { thingService } from 'services/thingService';

jest.mock('@grafana/runtime', () => ({ getBackendSrv: jest.fn(), getAppEvents: jest.fn(), locationService: {} }));

const PIPELINE_ID = 'urn:inference-pipelines:forecast';

describe('isPipelineToDelete', () => {
  it('asks the Thing of the current page for the full pipeline check', () => {
    const onPage = [
      { id: PIPELINE_ID, '@type': 'InferencePipeline' },
      // Same id prefix but not typed as a pipeline: it is deleted as a plain Thing
      { id: 'urn:inference-pipelines:imposter', '@type': 'Thing' },
    ];
    expect(isPipelineToDelete(PIPELINE_ID, onPage)).toBe(true);
    expect(isPipelineToDelete('urn:inference-pipelines:imposter', onPage)).toBe(false);
  });

  it('decides by the id prefix alone for a Thing of another page', () => {
    expect(isPipelineToDelete(PIPELINE_ID, [])).toBe(true);
    expect(isPipelineToDelete('urn:dev:sensor', [])).toBe(false);
  });
});

describe('deleteThingOrPipeline', () => {
  const deletePipeline = jest.spyOn(inferencePipelinesService, 'deletePipeline');
  const deleteThing = jest.spyOn(thingService, 'deleteThing');

  beforeEach(() => {
    deletePipeline.mockReset().mockResolvedValue(undefined);
    deleteThing.mockReset().mockResolvedValue(undefined);
  });

  it('deletes a pipeline through the pipelines API only', async () => {
    await deleteThingOrPipeline(PIPELINE_ID, true, true);
    expect(deletePipeline).toHaveBeenCalledWith(PIPELINE_ID);
    expect(deleteThing).not.toHaveBeenCalled();
  });

  it('deletes a pipeline Thing directly when Machine Learning is not configured', async () => {
    await deleteThingOrPipeline(PIPELINE_ID, true, false);
    expect(deleteThing).toHaveBeenCalledWith(PIPELINE_ID);
    expect(deletePipeline).not.toHaveBeenCalled();
  });

  it('deletes any other Thing through the Things service', async () => {
    await deleteThingOrPipeline('urn:dev:sensor', false);
    expect(deleteThing).toHaveBeenCalledWith('urn:dev:sensor');
    expect(deletePipeline).not.toHaveBeenCalled();
  });

  it('deletes the leftover Thing when the pipelines API does not know the pipeline (404)', async () => {
    deletePipeline.mockRejectedValue({ status: 404 });
    await deleteThingOrPipeline(PIPELINE_ID, true, true);
    expect(deleteThing).toHaveBeenCalledWith(PIPELINE_ID);
  });

  it('does not touch the Thing when the pipelines API fails otherwise, and reports it', async () => {
    deletePipeline.mockRejectedValue({ status: 502 });
    await expect(deleteThingOrPipeline(PIPELINE_ID, true, true)).rejects.toMatchObject({ status: 502 });
    expect(deleteThing).not.toHaveBeenCalled();
  });
});
