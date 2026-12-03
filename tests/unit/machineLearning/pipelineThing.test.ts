import {
  buildPipelineThingState,
  isPipelineThing,
  isPipelineThingId,
  mlUrls,
  pipelineFromThing,
  pipelineIdFromRoute,
  pipelineListCard,
  pipelineThingId,
} from 'pages/machineLearning/pipelines/pipelineThing';
import type { WoTThing } from 'types/wot.types';

/** A TD as the API answers it. */
const pipelineTd = (): WoTThing => ({
  '@context': 'https://www.w3.org/2022/wot/td/v1.1',
  '@type': 'InferencePipeline',
  id: 'urn:inference-pipelines:temperature-forecast',
  title: 'Temperature Forecast',
  description: 'Runs the model forecaster on schedule */5 * * * *.',
  properties: {
    cron_expression: { type: 'string', readOnly: true, const: '*/5 * * * *', forms: [] },
    ml_model: { type: 'string', readOnly: true, const: 'forecaster', forms: [] },
    source_things: { type: 'object', const: { 'urn:sensor': [{ property: 'temp', mapping_key: 'v1' }] }, forms: [] },
    static_inputs: { type: 'object', const: { region: 'north', limit: 80, strict: true }, forms: [] },
    target_events: { type: 'array', const: [{ topic: 'predictions.temp', event_type: 'HIGH_TEMP' }], forms: [] },
    status: { type: 'string', const: 'paused', forms: [] },
  },
  // The Things service adds nulls like this one; the type does not allow them
  links: null as unknown as undefined,
});

describe('pipeline Thing ids', () => {
  it('derives the id from the title like the API: lowercase, spaces as hyphens', () => {
    expect(pipelineThingId('Temperature Forecast')).toBe('urn:inference-pipelines:temperature-forecast');
    expect(pipelineThingId('a  b')).toBe('urn:inference-pipelines:a--b');
  });

  it('recognizes pipeline ids by their prefix only', () => {
    expect(isPipelineThingId('urn:inference-pipelines:x')).toBe(true);
    expect(isPipelineThingId('urn:pipelines:ml:7')).toBe(false);
    expect(isPipelineThingId('12')).toBe(false);
    expect(isPipelineThingId(undefined)).toBe(false);
  });

  it('needs both the pipeline type (as text or in a list) and the pipeline id to be a pipeline Thing', () => {
    const id = 'urn:inference-pipelines:x';
    expect(isPipelineThing({ id, '@type': 'InferencePipeline' })).toBe(true);
    expect(isPipelineThing({ id, '@type': ['Thing', 'InferencePipeline'] })).toBe(true);
    expect(isPipelineThing({ id, '@type': 'Connection' })).toBe(false);
    expect(isPipelineThing({ id })).toBe(false);
    expect(isPipelineThing({ id: 'urn:other:x', '@type': 'InferencePipeline' })).toBe(false);
    expect(isPipelineThing(undefined)).toBe(false);
  });

  it('reads the id of a URL param that arrives encoded or decoded, so it is encoded once', () => {
    const id = 'urn:inference-pipelines:x';
    expect(pipelineIdFromRoute(id)).toBe(id);
    expect(pipelineIdFromRoute(encodeURIComponent(id))).toBe(id);
    expect(pipelineIdFromRoute('%E0%A4%A')).toBe('%E0%A4%A');
  });
});

describe('page URLs', () => {
  it('encodes the Thing id in the details, edit and copy URLs', () => {
    const encoded = 'urn%3Ainference-pipelines%3Ax';
    expect(mlUrls.pipelineDetails('urn:inference-pipelines:x')).toMatch(new RegExp(`/resources/inference/pipelines/${encoded}$`));
    expect(mlUrls.editPipeline('urn:inference-pipelines:x')).toMatch(new RegExp(`/resources/inference/pipelines/${encoded}/edit$`));
    expect(mlUrls.duplicatePipeline('urn:inference-pipelines:x')).toMatch(new RegExp(`/resources/inference/pipelines/new\\?copyFrom=${encoded}$`));
  });

  it('keeps the preselected deployment of the new pipeline URL', () => {
    expect(mlUrls.newPipeline('my model')).toMatch(/\/pipelines\/new\?deployment=my%20model$/);
    expect(mlUrls.newPipeline()).toMatch(/\/pipelines\/new$/);
  });
});

describe('pipelineFromThing', () => {
  it('reads the configuration from the const of the properties', () => {
    expect(pipelineFromThing(pipelineTd())).toEqual({
      id: 'urn:inference-pipelines:temperature-forecast',
      name: 'Temperature Forecast',
      status: 'paused',
      cron: '*/5 * * * *',
      mlModel: 'forecaster',
      sourceThings: { 'urn:sensor': [{ property: 'temp', mapping_key: 'v1' }] },
      staticInputs: { region: 'north', limit: 80, strict: true },
      targetEvents: [{ topic: 'predictions.temp', event_type: 'HIGH_TEMP' }],
    });
  });

  it('falls back to empty values for missing optional properties, and to active', () => {
    const td = pipelineTd();
    delete td.properties?.source_things;
    delete td.properties?.static_inputs;
    delete td.properties?.status;
    expect(pipelineFromThing(td)).toMatchObject({ status: 'active', sourceThings: {}, staticInputs: {} });
  });

  it.each([
    ['null', null],
    ['text', 'not a TD'],
    ['a list', []],
    ['no properties', { id: 'x', title: 'x' }],
    ['null properties', { id: 'x', title: 'x', properties: null }],
    ['properties without const', { properties: { cron_expression: {}, ml_model: null, target_events: 4 } }],
    ['consts of the wrong type', { id: 7, title: 8, properties: { cron_expression: { const: 1 }, ml_model: { const: [] }, source_things: { const: 'x' }, static_inputs: { const: [1] }, target_events: { const: {} }, status: { const: 'unknown' } } }],
  ])('never throws on a malformed TD (%s)', (_name, td) => {
    expect(pipelineFromThing(td as unknown as WoTThing)).toMatchObject({
      status: 'active',
      cron: '',
      mlModel: '',
      sourceThings: {},
      staticInputs: {},
      targetEvents: [],
    });
  });

  it('drops the malformed entries of well-typed containers', () => {
    const td = pipelineTd();
    td.properties!.source_things.const = { 'urn:a': [{ property: 'p', mapping_key: 'k' }, { property: 1 }], 'urn:b': 'x' };
    td.properties!.static_inputs.const = { ok: 1, nested: { a: 1 }, nothing: null };
    td.properties!.target_events.const = [{ topic: 't', event_type: 'e' }, { topic: 't' }, null];
    expect(pipelineFromThing(td)).toMatchObject({
      sourceThings: { 'urn:a': [{ property: 'p', mapping_key: 'k' }], 'urn:b': [] },
      staticInputs: { ok: 1 },
      targetEvents: [{ topic: 't', event_type: 'e' }],
    });
  });
});

describe('pipelineListCard', () => {
  it('adds the status and model as tags to the card only, without touching the TD', () => {
    const td = pipelineTd();
    const card = pipelineListCard(td);
    expect(card.tags).toEqual(['paused', 'forecaster']);
    expect(td.tags).toBeUndefined();
    expect(card.id).toBe(td.id);
  });
});

describe('buildPipelineThingState', () => {
  const fetchedAt = '2026-01-01T00:00:00Z';

  it('shows the const values of the six configuration properties', () => {
    const state = buildPipelineThingState(pipelineTd(), fetchedAt);
    expect(state.meta).toEqual({ isUpdating: false, lastUpdate: fetchedAt });
    expect(Object.keys(state.data).sort()).toEqual(['cron_expression', 'ml_model', 'source_things', 'static_inputs', 'status', 'target_events']);
    expect(state.data.cron_expression).toEqual({ value: '*/5 * * * *', lastUpdate: fetchedAt });
    expect(state.data.status.value).toBe('paused');
    expect(state.data.static_inputs.value).toEqual({ region: 'north', limit: 80, strict: true });
  });

  it('takes the other properties from the real state, which never overrides the configuration', () => {
    const realState = {
      meta: { isUpdating: true, lastUpdate: 'x' },
      data: { notes: { value: 'hello', lastUpdate: 'y' }, status: { value: 'active', lastUpdate: 'y' } },
    };
    const state = buildPipelineThingState(pipelineTd(), fetchedAt, realState);
    expect(state.data.notes).toEqual({ value: 'hello', lastUpdate: 'y' });
    expect(state.data.status.value).toBe('paused');
  });
});
