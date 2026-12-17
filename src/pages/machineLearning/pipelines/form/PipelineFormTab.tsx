import React, { useEffect, useMemo, useState } from 'react';
import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { locationService } from '@grafana/runtime';
import { Alert, Button, Combobox, ComboboxOption, Field, Icon, IconButton, Input, RadioButtonGroup, useStyles2 } from '@grafana/ui';
import { AddButton, FormLayout, FormSection, getFormLayoutStyles, JsonEditor, ModeSwitch, RemoveButton, removeAt, replaceAt, useFormJsonSync } from 'components/forms';
import { SceneMode } from 'pages/things/form/ThingFormScene';
import { PropertyMapping, TargetEvent } from 'services/inferencePipelinesService';
import { PIPELINE_ID_PREFIX, PRESELECTED_DEPLOYMENT_PARAM, pipelineSlug } from '../pipelineThing';
import type { PipelineFormDraft, PipelineFormScene } from './PipelineFormScene';
import {
  buildPipelineThing,
  CRON_PATTERN,
  CRON_PRESETS,
  describeCron,
  emptyPipelineFields,
  findCronPreset,
  newMapping,
  newSourceThing,
  newStaticInput,
  newTargetEvent,
  pipelineContextOf,
  pipelineFieldsFromThing,
  pipelineFieldsIssue,
  pipelineJsonIssue,
  PipelineFormFields,
  SourceThingFields,
  StaticInputField,
  StaticInputType,
} from './pipelinePayload';
import { ThingPropertiesLoad, useDeployedModelOptions, useThingPropertyOptions, useThingSearch } from './pipelineFormData';
import { PipelinePreview } from './PipelinePreview';

const CUSTOM_SCHEDULE = 'custom';

const STATIC_TYPE_OPTIONS: Array<{ label: string; value: StaticInputType }> = [
  { label: 'Text', value: 'text' },
  { label: 'Number', value: 'number' },
  { label: 'Yes/No', value: 'boolean' },
];
const BOOLEAN_OPTIONS = [
  { label: 'true', value: 'true' },
  { label: 'false', value: 'false' },
];

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/**
 * Form of an inference pipeline (new, edit or copy): a guided form with a live preview of the flow the
 * pipeline will run, or the whole Thing Description written as JSON. It shows the load error instead of the
 * form when the pipeline to edit or copy could not be loaded, so a blank form can never overwrite it.
 */
export const PipelineFormTab = ({ model }: { model: PipelineFormScene }) => {
  const { loadFailed, error, initialFields } = model.useState();
  if (loadFailed) {
    return (
      <Alert severity="error" title="The pipeline could not be loaded">
        <span style={{ whiteSpace: 'pre-line' }}>{error}</span>
      </Alert>
    );
  }
  // The form starts from the loaded pipeline: its local state is created when this mounts, after the load
  return <PipelineFormEditor model={model} initialFields={initialFields ?? emptyPipelineFields()} />;
};

const PipelineFormEditor = ({ model, initialFields }: { model: PipelineFormScene; initialFields: PipelineFormFields }) => {
  const styles = { ...useStyles2(getFormLayoutStyles), ...useStyles2(getPipelineFormStyles) };
  const sceneState = model.useState();
  const { error, jsonString, mode } = sceneState;
  const context = pipelineContextOf(sceneState.loadedThing, mode === SceneMode.Edit, sceneState.isDuplicate);
  const { modelOptions, modelsError } = useDeployedModelOptions();
  const { searchThings, thingSearchError } = useThingSearch();

  const [fields, setFields] = useState<PipelineFormFields>(initialFields);
  const [isCustomSchedule, setIsCustomSchedule] = useState(false);
  // Whether the model is the user's (or the pipeline's) own choice, even an empty one, rather than the requested one
  const [isModelPicked, setIsModelPicked] = useState(initialFields.model !== '');
  // Read when the form mounts (not when the scene is built): the scene is cached between navigations
  const [requestedModel] = useState(() => {
    const param = locationService.getSearchObject()[PRESELECTED_DEPLOYMENT_PARAM];
    return typeof param === 'string' ? param : '';
  });
  // The options load asynchronously, so the requested model applies once it is among them; one that is not
  // deployed is ignored, and anything picked wins
  const requestedModelIsDeployed = requestedModel !== '' && modelOptions.some((option) => option.value === requestedModel);
  const selectedModel = isModelPicked ? fields.model : requestedModelIsDeployed ? requestedModel : '';
  const currentFields = useMemo<PipelineFormFields>(() => ({ ...fields, model: selectedModel }), [fields, selectedModel]);
  // A pipeline keeps its model even when it is not deployed any more: it is shown, not silently replaced
  const modelSelectOptions = useMemo(
    () =>
      selectedModel && !modelOptions.some((option) => option.value === selectedModel)
        ? [
            {
              label: selectedModel,
              value: selectedModel,
              description: modelOptions.length > 0 ? 'Current model, which is not among the deployed ones' : undefined,
            },
            ...modelOptions,
          ]
        : modelOptions,
    [modelOptions, selectedModel]
  );
  const getThingProperties = useThingPropertyOptions(fields.sourceThings.map((source) => source.thingId));

  const { inputMode, switchMode, discardModal } = useFormJsonSync({
    fields: currentFields,
    toJson: (formFields) => JSON.stringify(buildPipelineThing(formFields), null, 2),
    fromJson: (json) => pipelineFieldsFromThing(parseJson(json)),
    jsonString,
    setJsonString: model.setJsonString,
    onFieldsFromJson: (parsedFields) => {
      setFields(parsedFields);
      setIsModelPicked(true);
    },
    discardMessage:
      'This Thing Description is not one the form can show (for example its id does not match its title, or a property has no value). Going back to the form discards the changes made in the JSON.',
  });

  useEffect(() => {
    const draft: PipelineFormDraft = { inputMode, fields: currentFields };
    model.restartFormState(draft as unknown as Record<string, any>);
  }, [model, inputMode, currentFields]);

  const update = (changes: Partial<PipelineFormFields>) => setFields((previous) => ({ ...previous, ...changes }));
  const selectedPreset = isCustomSchedule ? undefined : findCronPreset(fields.cron);
  const scheduleOptions = [
    ...CRON_PRESETS.map((preset) => ({ label: preset.label, value: preset.cron })),
    { label: 'Custom', value: CUSTOM_SCHEDULE },
  ];

  const updateSourceThing = (index: number, changes: Partial<SourceThingFields>) =>
    setFields((previous) => ({ ...previous, sourceThings: replaceAt(previous.sourceThings, index, { ...previous.sourceThings[index], ...changes }) }));

  const updateMapping = (thingIndex: number, mappingIndex: number, changes: Partial<PropertyMapping>) =>
    setFields((previous) => {
      const source = previous.sourceThings[thingIndex];
      const mappings = replaceAt(source.mappings, mappingIndex, { ...source.mappings[mappingIndex], ...changes });
      return { ...previous, sourceThings: replaceAt(previous.sourceThings, thingIndex, { ...source, mappings }) };
    });

  const updateStaticInput = (index: number, changes: Partial<StaticInputField>) =>
    setFields((previous) => ({ ...previous, staticInputs: replaceAt(previous.staticInputs, index, { ...previous.staticInputs[index], ...changes }) }));

  const changeStaticInputType = (index: number, type: StaticInputType) => {
    const current = fields.staticInputs[index];
    if (current.type === type) {
      return;
    }
    // The typed text rarely fits the other type: start the value over (a boolean needs one of its two values)
    updateStaticInput(index, { type, value: type === 'boolean' ? 'true' : '' });
  };

  const updateTargetEvent = (index: number, changes: Partial<TargetEvent>) =>
    setFields((previous) => ({ ...previous, targetEvents: replaceAt(previous.targetEvents, index, { ...previous.targetEvents[index], ...changes }) }));

  const trimmedName = fields.name.trim();
  const errorAlert = error && (
    <Alert severity="error" title={mode === SceneMode.Edit ? 'The pipeline was not saved' : 'The pipeline was not created'}>
      <span style={{ whiteSpace: 'pre-line' }}>{error}</span>
    </Alert>
  );

  return (
    <div className={styles.page}>
      <ModeSwitch
        mode={inputMode}
        onChange={switchMode}
        formHint="Fill in the form, or switch to JSON to write the whole Thing Description."
        jsonHint="Write the whole Thing Description. Switching back to the form keeps it when the form can show it."
      />

      {inputMode === 'json' ? (
        <>
          <JsonEditor value={jsonString} onChange={model.setJsonString} issue={pipelineJsonIssue(jsonString, context)} />
          {errorAlert}
        </>
      ) : (
        <FormLayout preview={<PipelinePreview fields={currentFields} issue={pipelineFieldsIssue(currentFields, context)} />}>
          <FormSection
            step={1}
            title="General"
            description="How the pipeline is identified, when it runs and which model makes the predictions."
          >
            <Field
              noMargin
              label="Name"
              required
              description={
                mode === SceneMode.Edit
                  ? `Only capitals and similar can change: its id stays ${context.mode === 'edit' ? context.loaded.id : PIPELINE_ID_PREFIX}.`
                  : `Its id will be ${PIPELINE_ID_PREFIX}${trimmedName ? pipelineSlug(trimmedName) : '<name in lowercase, spaces as hyphens>'}`
              }
            >
              <Input
                value={fields.name}
                placeholder="Temperature forecast"
                onChange={(e) => update({ name: e.currentTarget.value })}
                required
              />
            </Field>
            <Field noMargin label="Schedule" required description={describeCron(fields.cron)}>
              <div className={styles.schedule}>
                <RadioButtonGroup
                  options={scheduleOptions}
                  value={selectedPreset?.cron ?? CUSTOM_SCHEDULE}
                  onChange={(value) => {
                    if (value === CUSTOM_SCHEDULE) {
                      setIsCustomSchedule(true);
                    } else {
                      setIsCustomSchedule(false);
                      update({ cron: value });
                    }
                  }}
                />
                {!selectedPreset && (
                  <Input
                    value={fields.cron}
                    placeholder="*/5 * * * *"
                    prefix={<Icon name="clock-nine" />}
                    onChange={(e) => update({ cron: e.currentTarget.value })}
                    pattern={CRON_PATTERN.source}
                    onInvalid={(e) => e.currentTarget.setCustomValidity('Write a cron expression with five fields: minute hour day month weekday.')}
                    onInput={(e) => e.currentTarget.setCustomValidity('')}
                    required
                  />
                )}
              </div>
            </Field>
            {modelsError && <Alert severity="warning" title={modelsError} />}
            <Field noMargin label="Deployed model" required description="Models are trained and deployed in Resources › Models.">
              <Combobox
                options={modelSelectOptions}
                // Passed with its label so that a model missing from the options is still displayed
                value={selectedModel ? { value: selectedModel, label: selectedModel } : null}
                prefixIcon="layer-group"
                placeholder={modelOptions.length === 0 ? 'No deployed models' : 'Select a deployed model'}
                onChange={(option: ComboboxOption<string> | null) => {
                  update({ model: option?.value ?? '' });
                  setIsModelPicked(true);
                }}
              />
            </Field>
          </FormSection>

          <FormSection
            step={2}
            title="Inputs"
            description="Optional. Thing properties read on every run, each one feeding a model input."
          >
            {thingSearchError && <Alert severity="warning" title={thingSearchError} />}
            {fields.sourceThings.length === 0 && (
              <div className={styles.emptyState}>
                <span>No input Things: the model will run with an empty input.</span>
              </div>
            )}
            {fields.sourceThings.map((source, thingIndex) => (
              <SourceThingCard
                key={thingIndex}
                source={source}
                properties={source.thingId ? getThingProperties(source.thingId) : undefined}
                searchThings={searchThings}
                onSelectThing={(option) => {
                  if (option?.value !== source.thingId) {
                    // The properties chosen for the previous Thing do not apply to the new one
                    updateSourceThing(thingIndex, { thingId: option?.value ?? '', thingLabel: option?.label, mappings: [newMapping()] });
                  }
                }}
                onRemove={() => update({ sourceThings: removeAt(fields.sourceThings, thingIndex) })}
                onChangeMapping={(mappingIndex, changes) => updateMapping(thingIndex, mappingIndex, changes)}
                onAddMapping={() => updateSourceThing(thingIndex, { mappings: [...source.mappings, newMapping()] })}
                onRemoveMapping={(mappingIndex) => updateSourceThing(thingIndex, { mappings: removeAt(source.mappings, mappingIndex) })}
              />
            ))}
            <div>
              <Button variant="secondary" icon="plus" onClick={() => update({ sourceThings: [...fields.sourceThings, newSourceThing()] })}>
                Add input Thing
              </Button>
            </div>
          </FormSection>

          <FormSection
            step={3}
            title="Fixed values"
            description="Optional. Model inputs that get the same value on every run, instead of a Thing property."
          >
            {fields.staticInputs.length === 0 && (
              <div className={styles.emptyState}>
                <span>No fixed values.</span>
              </div>
            )}
            {fields.staticInputs.map((input, index) => (
              <div key={index} className={styles.row}>
                <Input
                  className={styles.rowInput}
                  value={input.name}
                  placeholder="Model input (e.g. region)"
                  onChange={(e) => updateStaticInput(index, { name: e.currentTarget.value })}
                />
                <RadioButtonGroup
                  size="sm"
                  options={STATIC_TYPE_OPTIONS}
                  value={input.type}
                  onChange={(type) => changeStaticInputType(index, type)}
                />
                {input.type === 'boolean' ? (
                  <div className={styles.rowInput}>
                    <RadioButtonGroup size="sm" options={BOOLEAN_OPTIONS} value={input.value} onChange={(value) => updateStaticInput(index, { value })} />
                  </div>
                ) : (
                  <Input
                    className={styles.rowInput}
                    value={input.value}
                    prefix={input.type === 'number' ? '123' : 'abc'}
                    placeholder={input.type === 'number' ? 'e.g. 80 or 0.95' : 'Text (can be empty)'}
                    inputMode={input.type === 'number' ? 'decimal' : 'text'}
                    onChange={(e) => updateStaticInput(index, { value: e.currentTarget.value })}
                  />
                )}
                <RemoveButton label="fixed value" onClick={() => update({ staticInputs: removeAt(fields.staticInputs, index) })} />
              </div>
            ))}
            <AddButton label="Add fixed value" onClick={() => update({ staticInputs: [...fields.staticInputs, newStaticInput()] })} />
          </FormSection>

          <FormSection
            step={4}
            title="Outputs"
            description="Kafka topics where each prediction is published as a CloudEvent of the given type."
          >
            {fields.targetEvents.map((targetEvent, index) => (
              <div key={index} className={styles.row}>
                <Input
                  className={styles.rowInput}
                  value={targetEvent.topic}
                  placeholder="Kafka topic (e.g. predictions.temperature)"
                  onChange={(e) => updateTargetEvent(index, { topic: e.currentTarget.value })}
                  required
                />
                <Input
                  className={styles.rowInput}
                  value={targetEvent.event_type}
                  placeholder="Event type (e.g. HIGH_TEMP)"
                  prefix="type"
                  onChange={(e) => updateTargetEvent(index, { event_type: e.currentTarget.value })}
                  required
                />
                <IconButton
                  name="times"
                  aria-label="Remove output event"
                  tooltip={fields.targetEvents.length === 1 ? 'At least one output event is needed' : 'Remove'}
                  disabled={fields.targetEvents.length === 1}
                  onClick={() => update({ targetEvents: removeAt(fields.targetEvents, index) })}
                />
              </div>
            ))}
            <div>
              <Button variant="secondary" icon="plus" onClick={() => update({ targetEvents: [...fields.targetEvents, newTargetEvent()] })}>
                Add output event
              </Button>
            </div>
          </FormSection>

          {errorAlert}
        </FormLayout>
      )}
      {discardModal}
    </div>
  );
};

/** One input Thing: the Thing selector and its property → model input rows. */
const SourceThingCard = ({
  source,
  properties,
  searchThings,
  onSelectThing,
  onRemove,
  onChangeMapping,
  onAddMapping,
  onRemoveMapping,
}: {
  source: SourceThingFields;
  properties?: ThingPropertiesLoad;
  searchThings: (searchText: string) => Promise<Array<ComboboxOption<string>>>;
  onSelectThing: (option: ComboboxOption<string> | null) => void;
  onRemove: () => void;
  onChangeMapping: (mappingIndex: number, changes: Partial<PropertyMapping>) => void;
  onAddMapping: () => void;
  onRemoveMapping: (mappingIndex: number) => void;
}) => {
  const styles = { ...useStyles2(getFormLayoutStyles), ...useStyles2(getPipelineFormStyles) };
  const propertyOptions = properties?.options ?? [];
  let propertyPlaceholder = 'Property';
  if (!source.thingId) {
    propertyPlaceholder = 'Select the Thing first';
  } else if (properties?.isLoading) {
    propertyPlaceholder = 'Loading properties…';
  } else if (propertyOptions.length === 0) {
    propertyPlaceholder = 'No properties with a single value';
  }

  return (
    <div className={styles.thingCard}>
      <div className={styles.thingCardHeader}>
        <div className={styles.rowInput}>
          <Combobox
            options={searchThings}
            // The options are loaded on demand, so the selected Thing is passed with its label
            value={source.thingId ? { value: source.thingId, label: source.thingLabel || source.thingId } : null}
            prefixIcon="cube"
            placeholder="Search a Thing by title or id"
            onChange={onSelectThing}
          />
        </div>
        <IconButton name="trash-alt" aria-label="Remove input Thing" tooltip="Remove input Thing" onClick={onRemove} />
      </div>
      {properties?.error && (
        <Alert severity="warning" title={`Could not load the properties of ${source.thingId}`}>{properties.error}</Alert>
      )}
      <div className={styles.mappings}>
        {source.mappings.map((mapping, mappingIndex) => (
          <div key={mappingIndex} className={styles.row}>
            <div className={styles.rowInput}>
              <Combobox
                options={propertyOptions}
                value={mapping.property || null}
                placeholder={propertyPlaceholder}
                disabled={!source.thingId || propertyOptions.length === 0}
                loading={properties?.isLoading}
                onChange={(option: ComboboxOption<string> | null) => onChangeMapping(mappingIndex, { property: option?.value ?? '' })}
              />
            </div>
            <Icon name="arrow-right" className={styles.rowArrow} />
            <Input
              className={styles.rowInput}
              value={mapping.mapping_key}
              placeholder="Model input (e.g. v1)"
              onChange={(e) => onChangeMapping(mappingIndex, { mapping_key: e.currentTarget.value })}
              required
            />
            <IconButton
              name="times"
              aria-label="Remove property"
              tooltip={source.mappings.length === 1 ? 'Each input Thing needs a property' : 'Remove'}
              disabled={source.mappings.length === 1}
              onClick={() => onRemoveMapping(mappingIndex)}
            />
          </div>
        ))}
      </div>
      <div>
        <Button variant="secondary" fill="text" size="sm" icon="plus" onClick={onAddMapping}>
          Add property
        </Button>
      </div>
    </div>
  );
};

const getPipelineFormStyles = (theme: GrafanaTheme2) => ({
  page: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(2)};
  `,
  schedule: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(1)};
    align-items: flex-start;
    & > div {
      max-width: 100%;
      overflow-x: auto;
    }
  `,
  thingCard: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(1)};
    padding: ${theme.spacing(1.5)};
    border: 1px solid ${theme.colors.border.medium};
    border-left: 3px solid ${theme.colors.primary.border};
    border-radius: ${theme.shape.radius.default};
    background: ${theme.colors.background.secondary};
  `,
  thingCardHeader: css`
    display: flex;
    align-items: center;
    gap: ${theme.spacing(1)};
  `,
  mappings: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(1)};
    padding-left: ${theme.spacing(2)};
  `,
});
