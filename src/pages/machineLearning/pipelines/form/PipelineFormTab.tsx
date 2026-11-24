import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { locationService } from '@grafana/runtime';
import { PRESELECTED_DEPLOYMENT_PARAM } from '../pipelineThing';
import { Alert, Button, Combobox, ComboboxOption, Field, Icon, IconButton, Input, RadioButtonGroup, useStyles2 } from '@grafana/ui';
import type { ThingFormScene } from 'pages/things/form/ThingFormScene';
import { FormLayout, FormSection, getFormLayoutStyles, removeAt, replaceAt } from 'components/forms';
import { PropertyMapping, TargetEvent } from 'services/inferencePipelinesService';
import {
  CRON_PATTERN,
  CRON_PRESETS,
  describeCron,
  findCronPreset,
  PIPELINE_NAME_PATTERN,
  PipelineFormFields,
  SourceThingFields,
} from './pipelinePayload';
import { ThingPropertiesLoad, useDeployedModelOptions, useThingPropertyOptions, useThingSearch } from './pipelineFormData';
import { PipelinePreview } from './PipelinePreview';

const CUSTOM_SCHEDULE = 'custom';
const DEFAULT_CRON = '*/5 * * * *';

const newMapping = (): PropertyMapping => ({ property: '', mapping_key: '' });
const newSourceThing = (): SourceThingFields => ({ thingId: '', mappings: [newMapping()] });
const newTargetEvent = (): TargetEvent => ({ topic: '', event_type: '' });

/**
 * Form of a new inference pipeline: numbered sections on the left and, on the right, a live preview
 * of the flow the pipeline will run.
 */
export const PipelineFormTab = ({ model }: { model: ThingFormScene }) => {
  const styles = { ...useStyles2(getFormLayoutStyles), ...useStyles2(getPipelineFormStyles) };
  const { error } = model.useState();
  const { modelOptions, modelsError } = useDeployedModelOptions();
  const { searchThings, thingSearchError } = useThingSearch();

  const [name, setName] = useState('');
  const [cron, setCron] = useState(DEFAULT_CRON);
  const [isCustomSchedule, setIsCustomSchedule] = useState(false);
  // The user's own choice (even an empty one); undefined until they touch the field
  const [pickedModel, setPickedModel] = useState<string | undefined>(undefined);
  const [sourceThings, setSourceThings] = useState<SourceThingFields[]>([]);
  const [targetEvents, setTargetEvents] = useState<TargetEvent[]>([newTargetEvent()]);
  // Read when the form mounts (not when the scene is built): the scene is cached between navigations
  const [requestedModel] = useState(() => {
    const param = locationService.getSearchObject()[PRESELECTED_DEPLOYMENT_PARAM];
    return typeof param === 'string' ? param : '';
  });
  // The options load asynchronously, so the requested model applies once it is among them; one that is not
  // deployed is ignored, and anything the user picked wins
  const requestedModelIsDeployed = requestedModel !== '' && modelOptions.some((option) => option.value === requestedModel);
  const selectedModel = pickedModel ?? (requestedModelIsDeployed ? requestedModel : '');
  const setSelectedModel = setPickedModel;
  const getThingProperties = useThingPropertyOptions(sourceThings.map((source) => source.thingId));

  const fields: PipelineFormFields = { name, cron, model: selectedModel, sourceThings, targetEvents };
  useEffect(() => {
    model.restartFormState({ name, cron, model: selectedModel, sourceThings, targetEvents } as unknown as Record<string, any>);
  }, [model, name, cron, selectedModel, sourceThings, targetEvents]);

  const selectedPreset = isCustomSchedule ? undefined : findCronPreset(cron);
  const scheduleOptions = [
    ...CRON_PRESETS.map((preset) => ({ label: preset.label, value: preset.cron })),
    { label: 'Custom', value: CUSTOM_SCHEDULE },
  ];

  const updateSourceThing = (index: number, changes: Partial<SourceThingFields>) =>
    setSourceThings((previous) => replaceAt(previous, index, { ...previous[index], ...changes }));

  const updateMapping = (thingIndex: number, mappingIndex: number, changes: Partial<PropertyMapping>) =>
    setSourceThings((previous) => {
      const source = previous[thingIndex];
      const mappings = replaceAt(source.mappings, mappingIndex, { ...source.mappings[mappingIndex], ...changes });
      return replaceAt(previous, thingIndex, { ...source, mappings });
    });

  const updateTargetEvent = (index: number, changes: Partial<TargetEvent>) =>
    setTargetEvents((previous) => replaceAt(previous, index, { ...previous[index], ...changes }));

  return (
    <FormLayout preview={<PipelinePreview fields={fields} />}>
      <FormSection
        step={1}
        title="General"
        description="How the pipeline is identified, when it runs and which model makes the predictions."
      >
        <Field noMargin label="Name" required description="Also the name of its Kubernetes CronJob: lowercase letters, digits and hyphens.">
          <Input
            value={name}
            placeholder="temperature-forecast"
            onChange={(e) => setName(e.currentTarget.value)}
            pattern={PIPELINE_NAME_PATTERN.source}
            onInvalid={(e) => e.currentTarget.setCustomValidity('Use lowercase letters, digits and hyphens only, starting and ending with a letter or digit.')}
            onInput={(e) => e.currentTarget.setCustomValidity('')}
            required
          />
        </Field>
        <Field noMargin label="Schedule" required description={describeCron(cron)}>
          <div className={styles.schedule}>
            <RadioButtonGroup
              options={scheduleOptions}
              value={selectedPreset?.cron ?? CUSTOM_SCHEDULE}
              onChange={(value) => {
                if (value === CUSTOM_SCHEDULE) {
                  setIsCustomSchedule(true);
                } else {
                  setIsCustomSchedule(false);
                  setCron(value);
                }
              }}
            />
            {!selectedPreset && (
              <Input
                value={cron}
                placeholder="*/5 * * * *"
                prefix={<Icon name="clock-nine" />}
                onChange={(e) => setCron(e.currentTarget.value)}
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
            options={modelOptions}
            value={selectedModel || null}
            prefixIcon="brain"
            placeholder={modelOptions.length === 0 ? 'No deployed models' : 'Select a deployed model'}
            onChange={(option: ComboboxOption<string> | null) => setSelectedModel(option?.value ?? '')}
          />
        </Field>
      </FormSection>

      <FormSection
        step={2}
        title="Inputs"
        description="Optional. Thing properties read on every run, each one feeding a model input."
      >
        {thingSearchError && <Alert severity="warning" title={thingSearchError} />}
        {sourceThings.length === 0 && (
          <div className={styles.emptyState}>
            <span>No input Things: the model will run with an empty input.</span>
          </div>
        )}
        {sourceThings.map((source, thingIndex) => (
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
            onRemove={() => setSourceThings((previous) => removeAt(previous, thingIndex))}
            onChangeMapping={(mappingIndex, changes) => updateMapping(thingIndex, mappingIndex, changes)}
            onAddMapping={() => updateSourceThing(thingIndex, { mappings: [...source.mappings, newMapping()] })}
            onRemoveMapping={(mappingIndex) => updateSourceThing(thingIndex, { mappings: removeAt(source.mappings, mappingIndex) })}
          />
        ))}
        <div>
          <Button variant="secondary" icon="plus" onClick={() => setSourceThings((previous) => [...previous, newSourceThing()])}>
            Add input Thing
          </Button>
        </div>
      </FormSection>

      <FormSection
        step={3}
        title="Outputs"
        description="Kafka topics where each prediction is published as a CloudEvent of the given type."
      >
        {targetEvents.map((targetEvent, index) => (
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
              tooltip={targetEvents.length === 1 ? 'At least one output event is needed' : 'Remove'}
              disabled={targetEvents.length === 1}
              onClick={() => setTargetEvents((previous) => removeAt(previous, index))}
            />
          </div>
        ))}
        <div>
          <Button variant="secondary" icon="plus" onClick={() => setTargetEvents((previous) => [...previous, newTargetEvent()])}>
            Add output event
          </Button>
        </div>
      </FormSection>

      {error && <Alert severity="error" title="The pipeline was not created">{error}</Alert>}
    </FormLayout>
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
