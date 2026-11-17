import { buildPipelinePayload, describeCron, findCronPreset, PipelineFormFields } from 'pages/machineLearning/pipelines/form/pipelinePayload';

const validFields = (): PipelineFormFields => ({
  name: 'temperature-forecast',
  cron: '*/5 * * * *',
  model: 'forecaster',
  sourceThings: [
    { thingId: 'urn:sensor:a', mappings: [{ property: 'temp', mapping_key: 'v1' }] },
    { thingId: 'urn:sensor:b', mappings: [{ property: ' humidity ', mapping_key: 'v2' }] },
  ],
  targetEvents: [{ topic: 'predictions.temp', event_type: 'HIGH_TEMP' }],
});

describe('buildPipelinePayload', () => {
  it('builds the backend payload, grouping the mappings by Thing', () => {
    expect(buildPipelinePayload(validFields())).toEqual({
      name: 'temperature-forecast',
      cron_expression: '*/5 * * * *',
      ml_model: 'forecaster',
      source_things: {
        'urn:sensor:a': [{ property: 'temp', mapping_key: 'v1' }],
        'urn:sensor:b': [{ property: 'humidity', mapping_key: 'v2' }],
      },
      target_events: [{ topic: 'predictions.temp', event_type: 'HIGH_TEMP' }],
    });
  });

  it('rejects names that are not valid Kubernetes CronJob names', () => {
    expect(() => buildPipelinePayload({ ...validFields(), name: 'Temperature Forecast' })).toThrow(/lowercase/);
    expect(() => buildPipelinePayload({ ...validFields(), name: 'a'.repeat(53) })).toThrow(/lowercase/);
  });

  it('rejects schedules without five cron fields', () => {
    expect(() => buildPipelinePayload({ ...validFields(), cron: '*/5 * *' })).toThrow(/cron/);
  });

  it('accepts a pipeline without input Things', () => {
    expect(buildPipelinePayload({ ...validFields(), sourceThings: [] }).source_things).toEqual({});
  });

  it('rejects the same Thing in two inputs, since its mappings would overwrite each other', () => {
    const fields = validFields();
    fields.sourceThings[1].thingId = 'urn:sensor:a';
    expect(() => buildPipelinePayload(fields)).toThrow(/added twice/);
  });

  it('rejects a model input fed by two properties', () => {
    const fields = validFields();
    fields.sourceThings[1].mappings[0].mapping_key = 'v1';
    expect(() => buildPipelinePayload(fields)).toThrow(/"v1" is used twice/);
  });

  it('requires at least one complete output event', () => {
    expect(() => buildPipelinePayload({ ...validFields(), targetEvents: [] })).toThrow(/output event/);
    expect(() => buildPipelinePayload({ ...validFields(), targetEvents: [{ topic: 't', event_type: ' ' }] })).toThrow(/output event/);
  });
});

describe('cron schedule helpers', () => {
  it('recognizes a preset even with extra spaces', () => {
    expect(findCronPreset(' */5  * * * * ')?.label).toBe('5 min');
    expect(findCronPreset('0 12 * * 1')).toBeUndefined();
  });

  it('describes presets, custom expressions and incomplete ones', () => {
    expect(describeCron('0 * * * *')).toBe('Runs every hour, on the hour');
    expect(describeCron('0 12 * * 1')).toBe('Custom schedule: 0 12 * * 1');
    expect(describeCron('0 12')).toBe('Incomplete cron expression');
    expect(describeCron('')).toBe('No schedule yet');
  });
});
