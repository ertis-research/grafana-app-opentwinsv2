import React, { useEffect, useState } from 'react';
import { mlService } from 'services/mlServices';
import { css, cx } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { Alert, Field, InlineSwitch, Input, useStyles2 } from '@grafana/ui';
import { FormLayout, FormSection, getFormLayoutStyles, JsonEditor, ModeSwitch, replaceAt, useFormJsonSync } from 'components/forms';
import type { ThingFormScene } from 'pages/things/form/ThingFormScene';
import type { TrainingFormDraft } from './TrainingFormScene';
import { ColumnTable } from './ColumnTable';
import { DatasetFields } from './DatasetFields';
import { TrainingPreview } from './TrainingPreview';
import {
  buildLudwigConfig,
  ColumnFields,
  columnsFromDataset,
  DatasetSummary,
  emptyTrainingFields,
  parseLudwigConfig,
  TRAINING_PRESETS,
  TrainingFormFields,
  trainingJsonIssue,
  TrainingPreset,
} from './trainingPayload';

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/** Name derived from the CSV file, offered for the experiment and the model while they are empty. */
const nameFromFile = (fileName: string) =>
  fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '');

/** Waits for the user to stop typing before asking kMLOps whether a model name is taken. */
const NAME_CHECK_DELAY_MS = 400;

/**
 * Name of an existing model with the given name, or undefined. Training with that name adds a version
 * to it instead of creating a model, which the form tells the user.
 */
function useExistingModel(modelName: string): string | undefined {
  const [existing, setExisting] = useState<{ name: string; exists: boolean }>();
  useEffect(() => {
    if (!modelName) {
      return;
    }
    let isCurrent = true;
    const timeout = setTimeout(() => {
      mlService
        .getExperiment(modelName, false)
        .then(() => isCurrent && setExisting({ name: modelName, exists: true }))
        // kMLOps answers 404 for an unknown name; any other failure is not worth a warning here
        .catch(() => isCurrent && setExisting({ name: modelName, exists: false }));
    }, NAME_CHECK_DELAY_MS);
    return () => {
      isCurrent = false;
      clearTimeout(timeout);
    };
  }, [modelName]);
  // Only the answer for the name currently written counts
  return existing?.exists && existing.name === modelName ? modelName : undefined;
}

/**
 * Training form for users who do not know Ludwig: upload a CSV, say what to predict and from which
 * columns, and pick how long to train. The JSON mode edits the whole Ludwig configuration instead.
 */
export const TrainingFormTab = ({ model }: { model: ThingFormScene }) => {
  const styles = { ...useStyles2(getFormLayoutStyles), ...useStyles2(getTrainingFormStyles) };
  const { error, jsonString } = model.useState();
  const [fields, setFields] = useState<TrainingFormFields>(emptyTrainingFields);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const { inputMode, switchMode, discardModal } = useFormJsonSync({
    fields,
    toJson: (current) => JSON.stringify(buildLudwigConfig(current), null, 2),
    fromJson: (json) => parseLudwigConfig(parseJson(json), fields),
    jsonString,
    setJsonString: model.setJsonString,
    onFieldsFromJson: setFields,
    discardMessage:
      'This configuration has content the form cannot show (for example features that are not columns of the CSV, or kinds of data the guided form does not offer). Going back to the form discards the changes made in the JSON.',
  });

  useEffect(() => {
    const draft: TrainingFormDraft = { inputMode, fields };
    model.restartFormState(draft as unknown as Record<string, any>);
  }, [model, inputMode, fields]);

  const update = (changes: Partial<TrainingFormFields>) => setFields((previous) => ({ ...previous, ...changes }));
  const updateColumn = (index: number, changes: Partial<ColumnFields>) =>
    setFields((previous) => ({ ...previous, columns: replaceAt(previous.columns, index, { ...previous.columns[index], ...changes }) }));

  const loadDataset = (file: File, dataset: DatasetSummary) =>
    setFields((previous) => {
      const suggestedName = nameFromFile(dataset.fileName);
      return {
        ...previous,
        file,
        dataset,
        columns: columnsFromDataset(dataset),
        modelName: previous.modelName || suggestedName,
      };
    });
  const clearDataset = () => update({ file: null, dataset: null, columns: [] });

  const jsonIssue = inputMode === 'json' ? trainingJsonIssue(fields, jsonString) : null;
  const existingModel = useExistingModel(fields.modelName.trim());

  const selectPreset = (preset: Exclude<TrainingPreset, 'custom'>) =>
    update({ preset, epochs: String(TRAINING_PRESETS[preset].epochs), earlyStop: String(TRAINING_PRESETS[preset].earlyStop) });
  // Editing the numbers by hand leaves the presets
  const updateTraining = (changes: Partial<TrainingFormFields>) => update({ ...changes, preset: 'custom' });

  const generalSection = (
    <FormSection step={1} title="General" description="The model this training creates, or a new version of an existing model.">
      <Field
        noMargin
        label="Model name"
        required
        description="Letters, digits, dots, hyphens and underscores. Using the name of an existing model trains a new version of it."
      >
        <Input value={fields.modelName} placeholder="e.g. overheating-detector" onChange={(e) => update({ modelName: e.currentTarget.value })} />
      </Field>
      {existingModel && (
        <p className={styles.existingModel}>
          There is already a model called <strong>{existingModel}</strong>: this training adds a new version of it.
        </p>
      )}
    </FormSection>
  );

  const dataSection = (
    <FormSection step={3} title="Data" description="Examples the model learns from: a CSV file with one row per example.">
      <DatasetFields dataset={fields.dataset} onLoad={loadDataset} onClear={clearDataset} />
    </FormSection>
  );

  return (
    <div className={styles.page}>
      <ModeSwitch
        mode={inputMode}
        onChange={switchMode}
        formHint="Upload your data and mark what to predict: the form prepares the training. Or switch to JSON to write the Ludwig configuration."
        jsonHint="Write the whole Ludwig configuration. Its features must be columns of the CSV."
      />

      {inputMode === 'json' ? (
        <>
          {generalSection}
          <FormSection
            step={2}
            title="Training"
            description="The whole Ludwig configuration: input and output features, trainer and any other setting. Its features must be columns of the CSV."
          >
            {/* The issue goes at the bottom: it may be about the names or the data too, not only the JSON */}
            <JsonEditor framed={false} value={jsonString} onChange={model.setJsonString} issue={null} />
          </FormSection>
          {dataSection}
          {jsonIssue && <div className={styles.issue}>{jsonIssue}</div>}
          {error && <Alert severity="error" title="The training was not started">{error}</Alert>}
        </>
      ) : (
        <FormLayout preview={<TrainingPreview fields={fields} />}>
          {generalSection}
          <FormSection step={2} title="Training" description="How long the model trains. Longer trainings can learn more, but take more time.">
            <div className={styles.presets} role="radiogroup" aria-label="Training length">
              {(Object.keys(TRAINING_PRESETS) as Array<Exclude<TrainingPreset, 'custom'>>).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  role="radio"
                  aria-checked={fields.preset === preset}
                  className={cx(styles.preset, fields.preset === preset && styles.presetSelected)}
                  onClick={() => selectPreset(preset)}
                >
                  <span className={styles.presetTitle}>{TRAINING_PRESETS[preset].label}</span>
                  <span className={styles.presetDescription}>{TRAINING_PRESETS[preset].description}</span>
                  <span className={styles.presetDescription}>Up to {TRAINING_PRESETS[preset].epochs} epochs</span>
                </button>
              ))}
            </div>
            <InlineSwitch label="Advanced settings" showLabel transparent value={showAdvanced} onChange={(e) => setShowAdvanced(e.currentTarget.checked)} />
            {showAdvanced && (
              <div className={styles.advanced}>
                <Field noMargin label="Epochs" description="Times the model goes through all the data, at most.">
                  <Input value={fields.epochs} inputMode="numeric" onChange={(e) => updateTraining({ epochs: e.currentTarget.value })} />
                </Field>
                <Field noMargin label="Early stopping" description="Epochs without improving before the training stops.">
                  <Input value={fields.earlyStop} inputMode="numeric" onChange={(e) => updateTraining({ earlyStop: e.currentTarget.value })} />
                </Field>
                <Field noMargin label="Batch size" description='Examples per training step, or "auto".'>
                  <Input value={fields.batchSize} onChange={(e) => updateTraining({ batchSize: e.currentTarget.value })} />
                </Field>
                <Field noMargin label="Learning rate" description='Size of each learning step, or "auto".'>
                  <Input value={fields.learningRate} onChange={(e) => updateTraining({ learningRate: e.currentTarget.value })} />
                </Field>
              </div>
            )}
          </FormSection>
          {dataSection}

          {fields.dataset && (
            <FormSection
              step={4}
              title="Columns"
              description="Mark the column to predict, and which ones the model learns from. The kind of data is deduced from the values; change it if it is wrong."
            >
              <ColumnTable columns={fields.columns} onChange={updateColumn} />
            </FormSection>
          )}


          {error && <Alert severity="error" title="The training was not started">{error}</Alert>}
        </FormLayout>
      )}

      {discardModal}
    </div>
  );
};

const getTrainingFormStyles = (theme: GrafanaTheme2) => ({
  page: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(2)};
  `,
  existingModel: css`
    margin: 0;
    color: ${theme.colors.info.text};
  `,
  presets: css`
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: ${theme.spacing(1.5)};
    ${theme.breakpoints.down('md')} {
      grid-template-columns: minmax(0, 1fr);
    }
  `,
  preset: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(0.5)};
    text-align: left;
    padding: ${theme.spacing(1.5, 2)};
    border: 1px solid ${theme.colors.border.medium};
    border-radius: ${theme.shape.radius.default};
    background: ${theme.colors.background.secondary};
    color: ${theme.colors.text.primary};
    cursor: pointer;
    transition: border-color 0.15s, background 0.15s;
    &:hover {
      border-color: ${theme.colors.border.strong};
    }
    &:focus-visible {
      outline: 2px solid ${theme.colors.primary.main};
      outline-offset: 2px;
    }
  `,
  presetSelected: css`
    border-color: ${theme.colors.primary.border};
    background: ${theme.colors.primary.transparent};
    &:hover {
      border-color: ${theme.colors.primary.border};
    }
  `,
  presetTitle: css`
    font-weight: ${theme.typography.fontWeightMedium};
  `,
  presetDescription: css`
    font-size: ${theme.typography.bodySmall.fontSize};
    color: ${theme.colors.text.secondary};
  `,
  advanced: css`
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: ${theme.spacing(1.5)};
    ${theme.breakpoints.down('md')} {
      grid-template-columns: minmax(0, 1fr);
    }
  `,
});
