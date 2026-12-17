import {
  buildPipelineRequest,
  buildPipelineThing,
  describeCron,
  emptyPipelineFields,
  extractExtraContent,
  findCronPreset,
  humanizePipelineDescription,
  parseStaticInputValue,
  pipelineFieldsFromThing,
  pipelineFieldsIssue,
  PipelineFormContext,
  PipelineFormFields,
  pipelineJsonIssue,
  prepareJsonUpdate,
} from 'pages/machineLearning/pipelines/form/pipelinePayload';
import type { WoTThing } from 'types/wot.types';

const validFields = (): PipelineFormFields => ({
  name: 'Temperature Forecast',
  cron: '*/5 * * * *',
  model: 'forecaster',
  sourceThings: [
    { thingId: 'urn:sensor:a', mappings: [{ property: 'temp', mapping_key: 'v1' }] },
    { thingId: 'urn:sensor:b', mappings: [{ property: ' humidity ', mapping_key: 'v2' }] },
  ],
  staticInputs: [],
  targetEvents: [{ topic: 'predictions.temp', event_type: 'HIGH_TEMP' }],
  extraContent: {},
});

/** A TD as the API answers it, with the content the Things service adds. */
const storedTd = (): WoTThing => ({
  '@context': 'https://www.w3.org/2022/wot/td/v1.1',
  '@type': 'InferencePipeline',
  id: 'urn:inference-pipelines:temperature-forecast',
  title: 'Temperature Forecast',
  description: 'Runs the model forecaster on schedule */5 * * * *.',
  properties: {
    cron_expression: { type: 'string', readOnly: true, const: '*/5 * * * *', forms: [] },
    ml_model: { type: 'string', readOnly: true, const: 'forecaster', forms: [] },
    source_things: { type: 'object', const: { 'urn:sensor:a': [{ property: 'temp', mapping_key: 'v1' }] }, forms: [] },
    static_inputs: {
      type: 'object',
      const: { region: 'north', limit: 80, ratio: 0.5, strict: true, count: '1' },
      forms: [],
    },
    target_events: { type: 'array', const: [{ topic: 'predictions.temp', event_type: 'HIGH_TEMP' }], forms: [] },
    status: { type: 'string', const: 'paused', forms: [] },
    notes: { type: 'string', const: 'extra property' },
  },
  actions: { trigger: {}, pause: {}, resume: {} },
  events: { HIGH_TEMP: {} },
  links: [{ href: 'urn:other', rel: 'related' }],
  security: null,
  'otv2:rules': { r1: { when: 'x' } },
});

const create: PipelineFormContext = { mode: 'create' };
const edit = (): PipelineFormContext => ({ mode: 'edit', loaded: storedTd() });
const duplicate = (): PipelineFormContext => ({ mode: 'duplicate', source: storedTd() });

describe('buildPipelineThing', () => {
  it('builds the TD: id from the trimmed title, consts, no status and no generated content', () => {
    const td = buildPipelineThing({ ...validFields(), name: '  Temperature Forecast  ' });
    expect(td).toEqual({
      '@context': 'https://www.w3.org/2022/wot/td/v1.1',
      '@type': 'InferencePipeline',
      id: 'urn:inference-pipelines:temperature-forecast',
      title: 'Temperature Forecast',
      properties: {
        cron_expression: { const: '*/5 * * * *' },
        ml_model: { const: 'forecaster' },
        source_things: {
          const: {
            'urn:sensor:a': [{ property: 'temp', mapping_key: 'v1' }],
            'urn:sensor:b': [{ property: 'humidity', mapping_key: 'v2' }],
          },
        },
        static_inputs: { const: {} },
        target_events: { const: [{ topic: 'predictions.temp', event_type: 'HIGH_TEMP' }] },
      },
    });
  });

  it('sends the status only when the fields have one', () => {
    expect(buildPipelineThing({ ...validFields(), status: 'paused' }).properties?.status).toEqual({ const: 'paused' });
  });

  it('skips incomplete rows, so a half-filled form can still start the JSON editor', () => {
    const td = buildPipelineThing({
      ...emptyPipelineFields(),
      sourceThings: [
        { thingId: '', mappings: [] },
        { thingId: 'urn:a', mappings: [{ property: '', mapping_key: 'k' }] },
      ],
      staticInputs: [
        { name: 'limit', type: 'number', value: 'abc' },
        { name: '', type: 'text', value: 'x' },
      ],
    });
    expect(td.properties?.source_things.const).toEqual({});
    expect(td.properties?.static_inputs.const).toEqual({});
    expect(td.properties?.target_events.const).toEqual([]);
  });
});

describe('static input values', () => {
  const parse = (type: 'text' | 'number' | 'boolean', value: string) =>
    parseStaticInputValue({ name: 'x', type, value });

  it('keeps each type as typed: "1" stays text, number text becomes a number', () => {
    expect(parse('text', '1')).toEqual({ value: '1' });
    expect(parse('number', '1')).toEqual({ value: 1 });
    expect(parse('number', ' 0.95 ')).toEqual({ value: 0.95 });
    expect(parse('number', '-2e3')).toEqual({ value: -2000 });
    expect(parse('boolean', 'true')).toEqual({ value: true });
    expect(parse('boolean', 'false')).toEqual({ value: false });
  });

  it('allows empty text, as the API does', () => {
    expect(parse('text', '')).toEqual({ value: '' });
  });

  it.each(['', '  ', 'abc', 'NaN', 'Infinity', '1e999', '0x10', '1,5'])('rejects "%s" as a number', (text) => {
    expect(parse('number', text)).toHaveProperty('error');
  });

  it('rejects whole numbers beyond the safe JavaScript range, but not the safe limit', () => {
    expect(parse('number', String(Number.MAX_SAFE_INTEGER))).toEqual({ value: Number.MAX_SAFE_INTEGER });
    expect(parse('number', '9007199254740993')).toHaveProperty('error');
    expect(parse('number', '-9007199254740993')).toHaveProperty('error');
  });

  it('rejects a boolean that is neither true nor false', () => {
    expect(parse('boolean', '')).toHaveProperty('error');
  });
});

describe('pipelineFieldsIssue', () => {
  const issue = (changes: Partial<PipelineFormFields>, context: PipelineFormContext = create) =>
    pipelineFieldsIssue({ ...validFields(), ...changes }, context);

  it('accepts complete fields, with capitals and spaces in the name', () => {
    expect(issue({})).toBeNull();
    expect(issue({ sourceThings: [] })).toBeNull();
  });

  it('validates the name once converted to the Thing id', () => {
    expect(issue({ name: '   ' })).toMatch(/name/);
    expect(issue({ name: 'a'.repeat(53) })).toMatch(/at most 52/);
    expect(issue({ name: 'a'.repeat(52) })).toBeNull();
    expect(issue({ name: '-start' })).toMatch(/Kubernetes/);
    expect(issue({ name: 'end-' })).toMatch(/Kubernetes/);
    expect(issue({ name: 'under_score' })).toMatch(/Kubernetes/);
    expect(issue({ name: 'Ünïcode' })).toMatch(/Kubernetes/);
    expect(issue({ name: 'Two  Spaces' })).toBeNull();
  });

  it('rejects schedules without five cron fields', () => {
    expect(issue({ cron: '*/5 * *' })).toMatch(/cron/);
  });

  it('requires a model', () => {
    expect(issue({ model: '' })).toMatch(/model/);
  });

  it('rejects the same Thing in two inputs, since its mappings would overwrite each other', () => {
    const fields = validFields();
    fields.sourceThings[1].thingId = 'urn:sensor:a';
    expect(pipelineFieldsIssue(fields)).toMatch(/added twice/);
  });

  it('rejects a model input fed by two properties', () => {
    const fields = validFields();
    fields.sourceThings[1].mappings[0].mapping_key = 'v1';
    expect(pipelineFieldsIssue(fields)).toMatch(/"v1" is used twice/);
  });

  it('requires at least one complete output event', () => {
    expect(issue({ targetEvents: [] })).toMatch(/output event/);
    expect(issue({ targetEvents: [{ topic: 't', event_type: ' ' }] })).toMatch(/output event/);
  });

  describe('fixed values', () => {
    const withStatic = (...staticInputs: PipelineFormFields['staticInputs']) => issue({ staticInputs });

    it('accepts text, number and boolean values, and an empty text', () => {
      expect(
        withStatic(
          { name: 'region', type: 'text', value: '' },
          { name: 'limit', type: 'number', value: '80' },
          { name: 'strict', type: 'boolean', value: 'false' }
        )
      ).toBeNull();
    });

    it('needs a name, which is trimmed and cannot be used twice', () => {
      expect(withStatic({ name: ' ', type: 'text', value: 'x' })).toMatch(/needs a model input name/);
      expect(withStatic({ name: 'a', type: 'text', value: '1' }, { name: ' a ', type: 'number', value: '1' })).toMatch(
        /"a" is defined twice/
      );
    });

    it('cannot repeat the model input of a Thing property', () => {
      expect(withStatic({ name: 'v1', type: 'text', value: 'x' })).toMatch(
        /"v1" already gets its value from a Thing property/
      );
      expect(withStatic({ name: ' v2 ', type: 'text', value: 'x' })).toMatch(/one place only/);
    });

    it('explains an invalid number', () => {
      expect(withStatic({ name: 'limit', type: 'number', value: '' })).toMatch(/"limit" needs a number/);
      expect(withStatic({ name: 'limit', type: 'number', value: '9007199254740993' })).toMatch(/too large/);
    });
  });

  describe('contexts', () => {
    it('lets an edit change the capitals of the name, but not the id', () => {
      const loaded = pipelineFieldsFromThing(storedTd())!;
      expect(pipelineFieldsIssue({ ...loaded, name: 'TEMPERATURE forecast' }, edit())).toBeNull();
      expect(pipelineFieldsIssue({ ...loaded, name: 'Other name' }, edit())).toMatch(/keep its id/);
    });

    it('asks for another name when duplicating', () => {
      expect(issue({ name: 'Temperature Forecast' }, duplicate())).toMatch(/same id as the pipeline being copied/);
      expect(issue({ name: 'Temperature Forecast 2' }, duplicate())).toBeNull();
      expect(issue({ name: '' }, duplicate())).toMatch(/Write a name/);
    });
  });
});

describe('TD → fields → TD', () => {
  it('shows every well-formed pipeline in the form, keeping the order and the types', () => {
    const fields = pipelineFieldsFromThing(storedTd());
    expect(fields).toMatchObject({
      name: 'Temperature Forecast',
      cron: '*/5 * * * *',
      model: 'forecaster',
      status: 'paused',
      sourceThings: [{ thingId: 'urn:sensor:a', mappings: [{ property: 'temp', mapping_key: 'v1' }] }],
      targetEvents: [{ topic: 'predictions.temp', event_type: 'HIGH_TEMP' }],
      staticInputs: [
        { name: 'region', type: 'text', value: 'north' },
        { name: 'limit', type: 'number', value: '80' },
        { name: 'ratio', type: 'number', value: '0.5' },
        { name: 'strict', type: 'boolean', value: 'true' },
        { name: 'count', type: 'text', value: '1' },
      ],
    });
  });

  it('keeps links, rules and extra properties as extra content, without null extras or generated keys', () => {
    expect(extractExtraContent(storedTd() as Record<string, unknown>)).toEqual({
      links: [{ href: 'urn:other', rel: 'related' }],
      'otv2:rules': { r1: { when: 'x' } },
      properties: { notes: { type: 'string', const: 'extra property' } },
    });
  });

  it('round-trips the configuration and the extras without loss', () => {
    const fields = pipelineFieldsFromThing(storedTd())!;
    const rebuilt = buildPipelineThing(fields);
    expect(rebuilt).toMatchObject({
      id: 'urn:inference-pipelines:temperature-forecast',
      title: 'Temperature Forecast',
      links: [{ href: 'urn:other', rel: 'related' }],
      'otv2:rules': { r1: { when: 'x' } },
    });
    expect(rebuilt.properties).toMatchObject({
      notes: { type: 'string', const: 'extra property' },
      status: { const: 'paused' },
      static_inputs: { const: { region: 'north', limit: 80, ratio: 0.5, strict: true, count: '1' } },
    });
    // Reading what was built gives the same fields
    expect(pipelineFieldsFromThing(rebuilt)).toEqual(fields);
  });

  it('keeps extra @type and @context values next to the pipeline ones', () => {
    const td = {
      ...storedTd(),
      '@type': ['InferencePipeline', 'Custom'],
      '@context': ['https://www.w3.org/2022/wot/td/v1.1', { otv2: 'https://x/' }],
    };
    const fields = pipelineFieldsFromThing(td)!;
    expect(fields.extraContent['@type']).toEqual(['Custom']);
    const rebuilt = buildPipelineThing(fields);
    expect(rebuilt['@type']).toEqual(['InferencePipeline', 'Custom']);
    expect(rebuilt['@context']).toEqual(['https://www.w3.org/2022/wot/td/v1.1', { otv2: 'https://x/' }]);
  });

  it('accepts a TD with only the three required properties', () => {
    const td = {
      id: 'urn:inference-pipelines:min',
      title: 'min',
      properties: {
        cron_expression: { const: '* * * * *' },
        ml_model: { const: 'm' },
        target_events: { const: [] },
      },
    };
    expect(pipelineFieldsFromThing(td)).toMatchObject({
      sourceThings: [],
      staticInputs: [],
      status: undefined,
      extraContent: {},
    });
  });

  it('treats a duplicate as a copy that keeps the status and the extras', () => {
    const copy = { ...pipelineFieldsFromThing(storedTd())!, name: 'Copy' };
    const td = buildPipelineThing(copy);
    expect(td.id).toBe('urn:inference-pipelines:copy');
    expect(td.properties?.status).toEqual({ const: 'paused' });
    expect(td.links).toHaveLength(1);
    expect(pipelineFieldsIssue(copy, duplicate())).toBeNull();
  });

  it.each([
    ['a non-object', 'text'],
    ['an id that does not match the title', { ...storedTd(), id: 'urn:inference-pipelines:other' }],
    ['an id of another kind', { ...storedTd(), id: 'urn:connections:x' }],
    ['a title that is not text', { ...storedTd(), title: 4 }],
    ['no properties', { ...storedTd(), properties: undefined }],
    [
      'a missing required property',
      (() => {
        const td = storedTd();
        delete td.properties?.cron_expression;
        return td;
      })(),
    ],
    [
      'a property without const',
      (() => {
        const td = storedTd();
        td.properties!.ml_model = {};
        return td;
      })(),
    ],
    [
      'an explicit null property',
      (() => {
        const td = storedTd();
        td.properties!.source_things = null;
        return td;
      })(),
    ],
    [
      'a null const',
      (() => {
        const td = storedTd();
        td.properties!.static_inputs = { const: null };
        return td;
      })(),
    ],
    [
      'a cron that is not text',
      (() => {
        const td = storedTd();
        td.properties!.cron_expression = { const: 5 };
        return td;
      })(),
    ],
    [
      'target events of the wrong shape',
      (() => {
        const td = storedTd();
        td.properties!.target_events = { const: [{ topic: 't' }] };
        return td;
      })(),
    ],
    [
      'source things of the wrong shape',
      (() => {
        const td = storedTd();
        td.properties!.source_things = { const: { a: 'x' } };
        return td;
      })(),
    ],
    [
      'a static value that is a list',
      (() => {
        const td = storedTd();
        td.properties!.static_inputs = { const: { a: [1] } };
        return td;
      })(),
    ],
    [
      'a static value that is null',
      (() => {
        const td = storedTd();
        td.properties!.static_inputs = { const: { a: null } };
        return td;
      })(),
    ],
    [
      'an empty static name',
      (() => {
        const td = storedTd();
        td.properties!.static_inputs = { const: { '': 1 } };
        return td;
      })(),
    ],
    [
      'an unknown status',
      (() => {
        const td = storedTd();
        td.properties!.status = { const: 'stopped' };
        return td;
      })(),
    ],
    ['links that are not a list', { ...storedTd(), links: {} }],
    [
      'an extra property that is not an object',
      (() => {
        const td = storedTd();
        td.properties!.notes = 'x';
        return td;
      })(),
    ],
    ['an @type that is not text', { ...storedTd(), '@type': [1] }],
  ])('refuses %s, so the form never shows a TD it would change', (_name, td) => {
    expect(pipelineFieldsFromThing(td)).toBeNull();
  });
});

describe('pipelineJsonIssue', () => {
  const json = (td: unknown) => JSON.stringify(td);

  it('accepts what the form writes', () => {
    expect(pipelineJsonIssue(json(buildPipelineThing(validFields())))).toBeNull();
  });

  it('shows the parse error in the editor', () => {
    expect(pipelineJsonIssue('{ "id": ')).toMatch(/not valid JSON/);
  });

  it('applies the same rules as the form', () => {
    const td = buildPipelineThing({ ...validFields(), targetEvents: [] });
    expect(pipelineJsonIssue(json(td))).toMatch(/output event/);
    expect(
      pipelineJsonIssue(json({ ...buildPipelineThing(validFields()), id: 'urn:inference-pipelines:other' }))
    ).toMatch(/"id" must be urn:inference-pipelines:temperature-forecast/);
    const repeated = buildPipelineThing({ ...validFields(), staticInputs: [{ name: 'v1', type: 'text', value: 'x' }] });
    expect(pipelineJsonIssue(json(repeated))).toMatch(/one place only/);
    const big = buildPipelineThing(validFields());
    big.properties!.static_inputs = { const: { a: 1e21 } };
    expect(pipelineJsonIssue(json(big))).toMatch(/too large/);
  });

  it('checks the id against the context: an edit keeps it, a copy changes it', () => {
    const sameAsLoaded = json(storedTd());
    expect(pipelineJsonIssue(sameAsLoaded, edit())).toBeNull();
    expect(pipelineJsonIssue(sameAsLoaded, duplicate())).toMatch(/same id as the pipeline being copied/);
    const renamed = { ...storedTd(), id: 'urn:inference-pipelines:new-name', title: 'New Name' };
    expect(pipelineJsonIssue(json(renamed), edit())).toMatch(/keep its id/);
    expect(pipelineJsonIssue(json(renamed), duplicate())).toBeNull();
  });

  describe('editing', () => {
    const without = (...keys: string[]) => {
      const td = storedTd() as Record<string, unknown>;
      keys.forEach((key) => delete td[key]);
      return td;
    };

    it('lets a list or an object that was loaded be removed, since it is sent empty', () => {
      expect(pipelineJsonIssue(json(without('links', 'otv2:rules')), edit())).toBeNull();
    });

    it('says an extra property, a scalar key or an extra @type value cannot be removed', () => {
      const noProperty = storedTd();
      delete noProperty.properties!.notes;
      expect(pipelineJsonIssue(json(noProperty), edit())).toMatch(/property "notes" cannot be removed/);

      const loadedWithScalar: PipelineFormContext = {
        mode: 'edit',
        loaded: { ...storedTd(), version: 'v1', '@type': ['InferencePipeline', 'Custom'] },
      };
      expect(pipelineJsonIssue(json(storedTd()), loadedWithScalar)).toMatch(/"version" cannot be removed/);
      expect(pipelineJsonIssue(json({ ...storedTd(), version: 'v1' }), loadedWithScalar)).toMatch(
        /@type value "Custom" cannot be removed/
      );
    });

    it('does not mind the null extras the Things service adds', () => {
      expect(pipelineJsonIssue(json(without('security')), edit())).toBeNull();
    });

    it('applies to the form too, once a JSON edit has dropped content', () => {
      const loaded = pipelineFieldsFromThing(storedTd())!;
      const properties = loaded.extraContent.properties;
      // Lists and objects can be removed: they are sent empty
      expect(pipelineFieldsIssue({ ...loaded, extraContent: { properties } }, edit())).toBeNull();
      expect(pipelineFieldsIssue({ ...loaded, extraContent: { links: [], 'otv2:rules': {} } }, edit())).toMatch(
        /property "notes" cannot be removed/
      );
    });
  });
});

describe('request body', () => {
  it('sends the JSON as written when creating or copying', () => {
    const td = { ...buildPipelineThing(validFields()), custom: 1 };
    const draft = { inputMode: 'json' as const, fields: validFields(), jsonString: JSON.stringify(td) };
    expect(buildPipelineRequest(draft, create)).toEqual(td);
    expect(buildPipelineRequest(draft, duplicate())).toEqual(td);
  });

  it('sends the form values, with the status of a copy', () => {
    const fields = { ...pipelineFieldsFromThing(storedTd())!, name: 'Copy' };
    const body = buildPipelineRequest({ inputMode: 'form', fields, jsonString: '' }, duplicate());
    expect(body.properties?.status).toEqual({ const: 'paused' });
    expect(
      buildPipelineRequest({ inputMode: 'form', fields: validFields(), jsonString: '' }, create).properties?.status
    ).toBeUndefined();
  });

  describe('editing', () => {
    it('does not send a status that equals the loaded one, so a pause done meanwhile is not undone', () => {
      const fields = pipelineFieldsFromThing(storedTd())!;
      expect(
        buildPipelineRequest({ inputMode: 'form', fields, jsonString: '' }, edit()).properties?.status
      ).toBeUndefined();
      const json = JSON.stringify(storedTd());
      expect(
        buildPipelineRequest({ inputMode: 'json', fields, jsonString: json }, edit()).properties?.status
      ).toBeUndefined();
    });

    it('sends the status when the JSON changes it', () => {
      const td = storedTd();
      td.properties!.status = { const: 'active' };
      const body = buildPipelineRequest(
        { inputMode: 'json', fields: validFields(), jsonString: JSON.stringify(td) },
        edit()
      );
      expect(body.properties?.status).toEqual({ const: 'active' });
    });

    it('sends the lists and objects that were removed as empty ones, and keeps the others', () => {
      const td = storedTd() as Record<string, unknown>;
      delete td.links;
      td['otv2:rules'] = null;
      const body = prepareJsonUpdate(td, storedTd());
      expect(body.links).toEqual([]);
      expect(body['otv2:rules']).toEqual({});
      expect(body.properties?.notes).toBeDefined();
    });

    it('does not change the JSON it receives', () => {
      const td = storedTd();
      const copy = JSON.parse(JSON.stringify(td));
      prepareJsonUpdate(td, storedTd());
      expect(td).toEqual(copy);
    });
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

describe('humanizePipelineDescription', () => {
  it('writes a preset schedule of the generated description in words', () => {
    expect(humanizePipelineDescription('Runs the model press_failure on schedule * * * * *.', '* * * * *')).toBe(
      'Runs the model press_failure every minute.'
    );
  });

  it('leaves custom schedules and descriptions written by people unchanged', () => {
    expect(humanizePipelineDescription('Runs the model m on schedule 0 12 * * 1.', '0 12 * * 1')).toBe(
      'Runs the model m on schedule 0 12 * * 1.'
    );
    expect(humanizePipelineDescription('Predicts press failures.', '* * * * *')).toBe('Predicts press failures.');
  });
});
