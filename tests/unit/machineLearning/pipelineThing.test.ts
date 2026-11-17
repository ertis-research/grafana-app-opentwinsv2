import { buildDefaultPipelineThing, buildPipelineThingState, parsePipelineId, pipelineThingId } from 'pages/machineLearning/pipelines/pipelineThing';
import { InferencePipeline } from 'services/inferencePipelinesService';

const pipeline: InferencePipeline = {
  id: 7,
  name: 'temperature-forecast',
  status: 'active',
  cron: '*/5 * * * *',
  ml_model: 'forecaster',
  source_things: { 'urn:sensor': [{ property: 'temp', mapping_key: 'v1' }] },
  target_events: [{ topic: 'predictions.temp', event_type: 'HIGH_TEMP' }],
};

describe('pipeline Thing ids', () => {
  it('round-trips the backend id through the Thing id', () => {
    expect(pipelineThingId(7)).toBe('urn:pipelines:ml:7');
    expect(parsePipelineId(pipelineThingId(7))).toBe(7);
  });

  it('accepts the plain numeric id of the URL and rejects anything else', () => {
    expect(parsePipelineId('12')).toBe(12);
    expect(parsePipelineId('new')).toBeNull();
    expect(parsePipelineId('urn:pipelines:ml:abc')).toBeNull();
  });
});

describe('buildDefaultPipelineThing', () => {
  it('describes the pipeline as an InferencePipeline Thing', () => {
    const thing = buildDefaultPipelineThing(pipeline);
    expect(thing).toMatchObject({ id: 'urn:pipelines:ml:7', title: 'temperature-forecast', '@type': 'InferencePipeline', tags: ['active', 'forecaster'] });
    expect(Object.keys(thing.properties ?? {})).toEqual(['status', 'cronExpression', 'mlModel']);
    expect(Object.keys(thing.actions ?? {})).toEqual(['trigger', 'pause', 'resume']);
  });

  it('declares one event per output event, published on its Kafka topic', () => {
    const thing = buildDefaultPipelineThing(pipeline);
    expect(Object.keys(thing.events)).toEqual(['HIGH_TEMP']);
    expect(thing.events.HIGH_TEMP.forms).toEqual([{ href: 'kafka://predictions.temp', op: 'subscribeevent' }]);
  });

  it('reads the schedule under its backend name when the alias is missing', () => {
    const { cron, ...withoutAlias } = pipeline;
    const state = buildPipelineThingState({ ...withoutAlias, cron_expression: '0 * * * *' }, '2026-01-01T00:00:00Z');
    expect(state.data.cronExpression.value).toBe('0 * * * *');
  });
});
