import React, { useEffect, useMemo, useRef, useState } from 'react';
import { mlService } from 'services/mlServices';
import { ROUTES } from 'app-constants';
import { prefixRoute } from 'utils/utils.routing';
import { css, cx } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { Alert, Field, InlineSwitch, Input, TextLink, useStyles2 } from '@grafana/ui';
import { FormLayout, FormSection, getFormLayoutStyles, JsonEditor, ModeSwitch, replaceAt, useFormJsonSync } from 'components/forms';
import type { TrainingFormDraft, TrainingFormScene, TrainingFormSceneState } from './TrainingFormScene';
import { ColumnTable } from './ColumnTable';
import { DatasetFields } from './DatasetFields';
import { TrainingPreview } from './TrainingPreview';
import {
  applyLockedFeatures,
  buildLudwigConfig,
  ColumnFields,
  columnsFromDataset,
  DatasetSummary,
  emptyTrainingFields,
  ModelNameCheck,
  modelNameIssue,
  parseLudwigConfig,
  readConfigObject,
  TRAINING_PRESETS,
  TrainingFormFields,
  trainingJsonIssue,
  TrainingPreset,
  unguidedFeatures,
  versionFeaturesOf,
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

const SUBMIT_ERROR_TITLES: Record<NonNullable<TrainingFormSceneState['submitErrorKind']>, string> = {
  features: 'The features do not match the previous versions',
  in_progress: 'This model is already training',
  invalid_config: 'The configuration is not valid',
  temporary: 'Temporary problem',
  other: 'The training was not started',
};

/** Waits for the user to stop typing before asking kMLOps whether a model name is taken. */
const NAME_CHECK_DELAY_MS = 400;

/**
 * Asks kMLOps whether the model name written exists and reports it to the scene, whose submit rules
 * block taking a name in "Add model" and a missing one when adding a version.
 */
function useModelNameCheck(modelName: string, delayMs: number, report: (check: ModelNameCheck) => void) {
  useEffect(() => {
    if (!modelName) {
      return;
    }
    let isCurrent = true;
    const timeout = setTimeout(() => {
      mlService
        .getExperiment(modelName, false)
        // The same answer gives the configuration of the model, which fixes the features of a new version
        .then((experiment) => isCurrent && report({ name: modelName, status: 'exists', previousConfig: experiment?.config }))
        // kMLOps answers 404 for an unknown name; any other failure must not block the form
        .catch((error: { status?: number }) => isCurrent && report({ name: modelName, status: error?.status === 404 ? 'missing' : 'unknown' }));
    }, delayMs);
    return () => {
      isCurrent = false;
      clearTimeout(timeout);
    };
  }, [modelName, delayMs, report]);
}

/**
 * Training form for users who do not know Ludwig: upload a CSV, say what to predict and from which
 * columns, and pick how long to train. The JSON mode edits the whole Ludwig configuration instead.
 */
export const TrainingFormTab = ({ model }: { model: TrainingFormScene }) => {
  const styles = { ...useStyles2(getFormLayoutStyles), ...useStyles2(getTrainingFormStyles) };
  const { error, submitErrorKind, jsonString, versionOf, nameCheck } = model.useState() as unknown as TrainingFormSceneState;
  const versionFeatures = useMemo(() => versionFeaturesOf(versionOf, nameCheck), [versionOf, nameCheck]);
  const lockedFeatures = versionFeatures?.kind === 'locked' ? versionFeatures.features : undefined;
  const previousConfig = useMemo(() => (lockedFeatures ? readConfigObject(nameCheck?.previousConfig) : null), [lockedFeatures, nameCheck]);
  // In version mode only the name is preset; everything else starts as for a new model
  const initialFields = (modelName: string | undefined): TrainingFormFields => ({ ...emptyTrainingFields(), modelName: modelName ?? '' });
  const [typedFields, setFields] = useState<TrainingFormFields>(() => initialFields(versionOf));
  // The fixed features may be known before or after the CSV is loaded, so they are applied on top of what
  // the user did instead of copied into the state. Skipped when the guided form cannot show a fixed type:
  // the issue then sends the user to the JSON mode.
  const fields = useMemo(
    () =>
      lockedFeatures && unguidedFeatures(lockedFeatures).length === 0
        ? { ...typedFields, columns: applyLockedFeatures(typedFields.columns, lockedFeatures) }
        : typedFields,
    [typedFields, lockedFeatures]
  );
  const [showAdvanced, setShowAdvanced] = useState(false);

  // The page can keep this form open while the URL changes to another model (or to a new model)
  const shownVersionOf = useRef(versionOf);
  useEffect(() => {
    if (shownVersionOf.current !== versionOf) {
      shownVersionOf.current = versionOf;
      setFields(initialFields(versionOf));
    }
  }, [versionOf]);

  const { inputMode, switchMode, discardModal } = useFormJsonSync({
    fields,
    // Without a CSV the form has no features yet: a new version starts from the configuration of the model
    toJson: (current) => JSON.stringify(previousConfig && !current.dataset ? previousConfig : buildLudwigConfig(current), null, 2),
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
        columns: columnsFromDataset(dataset), // locked on top of this state when the model fixes its features
        // The name of a version is fixed: the file name must not replace it
        modelName: versionOf ? previous.modelName : previous.modelName || suggestedName,
      };
    });
  const clearDataset = () => update({ file: null, dataset: null, columns: [] });

  const trimmedName = fields.modelName.trim();
  // Only an answer about the name written now counts (see modelNameIssue)
  const currentCheck = nameCheck?.name === trimmedName ? nameCheck.status : undefined;
  // The model of a version is checked at once: the page opens from a link, not from typing
  useModelNameCheck(trimmedName, versionOf ? 0 : NAME_CHECK_DELAY_MS, model.setNameCheck);
  const nameIssue = modelNameIssue(fields.modelName, versionOf, nameCheck);
  const nameTakenInNewMode = !versionOf && currentCheck === 'exists';
  const modelMissingInVersionMode = !!versionOf && currentCheck === 'missing';
  const jsonIssue = inputMode === 'json' ? (nameIssue ?? trainingJsonIssue(fields, jsonString, versionFeatures)) : null;

  const selectPreset = (preset: Exclude<TrainingPreset, 'custom'>) =>
    update({ preset, epochs: String(TRAINING_PRESETS[preset].epochs), earlyStop: String(TRAINING_PRESETS[preset].earlyStop) });
  // Editing the numbers by hand leaves the presets
  const updateTraining = (changes: Partial<TrainingFormFields>) => update({ ...changes, preset: 'custom' });

  const generalSection = (
    <FormSection
      step={1}
      title={
        versionOf ? (
          <>
            New version of <strong>{versionOf}</strong>
          </>
        ) : (
          'General'
        )
      }
      description={versionOf ? 'Trains a new version of this model with new data or settings.' : 'The model this training creates.'}
    >
      <Field
        noMargin
        label="Model name"
        required={!versionOf}
        description={versionOf ? 'The name of a model cannot change.' : 'Letters, digits, dots, hyphens and underscores.'}
        invalid={nameTakenInNewMode}
      >
        <Input
          value={fields.modelName}
          placeholder="e.g. overheating-detector"
          readOnly={!!versionOf}
          disabled={!!versionOf}
          onChange={(e) => update({ modelName: e.currentTarget.value })}
        />
      </Field>
      {nameTakenInNewMode && (
        <p className={styles.nameError} role="alert">
          A model called <strong>{trimmedName}</strong> already exists.{' '}
          <TextLink href={prefixRoute(`${ROUTES.Models}/new?model=${encodeURIComponent(trimmedName)}`)} inline>
            Train a new version of {trimmedName} instead
          </TextLink>
        </p>
      )}
      {modelMissingInVersionMode && <Alert severity="error" title={`There is no model called ${versionOf}.`} />}
      {versionFeatures?.kind === 'locked' && (
        <Alert severity="info" title="Same inputs and outputs">
          Versions of a model keep the same inputs and outputs, so they cannot be changed here. To use other columns, create a new model.
        </Alert>
      )}
      {versionFeatures?.kind === 'unreadable' && (
        <Alert severity="warning" title="The features of this model could not be read">
          Nothing is locked here, but the server checks that this version has the same inputs and outputs as the previous ones and rejects it otherwise.
        </Alert>
      )}
      {versionOf && (
        <TextLink href={prefixRoute(`${ROUTES.Models}/${encodeURIComponent(versionOf)}`)} icon="arrow-left">
          Back to model
        </TextLink>
      )}
    </FormSection>
  );

  const submitError = error && (
    <Alert severity={submitErrorKind === 'temporary' ? 'warning' : 'error'} title={SUBMIT_ERROR_TITLES[submitErrorKind ?? 'other']}>
      {error}
      {submitErrorKind === 'in_progress' && versionOf && (
        <>
          {' '}
          <TextLink href={prefixRoute(`${ROUTES.Models}/${encodeURIComponent(versionOf)}`)} inline>
            Open the model to wait for the training or cancel it
          </TextLink>
        </>
      )}
    </Alert>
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
          {submitError}
        </>
      ) : (
        <FormLayout preview={<TrainingPreview fields={fields} nameIssue={nameIssue} versionFeatures={versionFeatures} />}>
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
              description={
                lockedFeatures
                  ? 'The columns the model uses are fixed by its previous versions; the rest are ignored.'
                  : 'Mark the column to predict, and which ones the model learns from. The kind of data is deduced from the values; change it if it is wrong.'
              }
            >
              <ColumnTable columns={fields.columns} onChange={updateColumn} />
            </FormSection>
          )}

          {submitError}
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
  nameError: css`
    margin: 0;
    color: ${theme.colors.error.text};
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
