import React from 'react';
import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { useStyles2 } from '@grafana/ui';
import { Flow, FlowArrow, FlowNode, getFormLayoutStyles, PreviewDocument, PreviewPanel } from 'components/forms';
import {
  buildLudwigConfig,
  FEATURE_TYPE_LABELS,
  TASK_DESCRIPTIONS,
  TRAINING_PRESETS,
  trainingFormIssue,
  TrainingFormFields,
  VersionFeatures,
} from './trainingPayload';

/**
 * Live summary of the training: the data, what the model learns from, how long it trains and what it
 * predicts. It also tells the names of the model inputs, which inference pipelines use later.
 */
export const TrainingPreview = ({
  fields,
  nameIssue = null,
  versionFeatures,
}: {
  fields: TrainingFormFields;
  nameIssue?: string | null;
  /** Features fixed by the previous versions of the model, when adding a version. */
  versionFeatures?: VersionFeatures;
}) => {
  const styles = { ...useStyles2(getFormLayoutStyles), ...useStyles2(getPreviewStyles) };
  const issue = nameIssue ?? trainingFormIssue(fields, versionFeatures);
  const inputs = fields.columns.filter((column) => column.role === 'input');
  const outputs = fields.columns.filter((column) => column.role === 'output');
  const presetLabel = fields.preset === 'custom' ? 'Custom training' : `${TRAINING_PRESETS[fields.preset].label} training`;

  return (
    <PreviewPanel
      eyebrow="Training preview"
      name={fields.modelName.trim()}
      emptyName="unnamed model"
      chip={{ icon: 'clock-nine', text: `${presetLabel} · up to ${fields.epochs || '…'} epochs` }}
      issue={issue}
    >
      <Flow>
        <FlowNode icon="file-alt" title={fields.dataset?.fileName ?? 'No data yet'} muted={!fields.dataset}>
          {fields.dataset ? `${fields.dataset.rowCount} rows · ${fields.dataset.columns.length} columns` : 'Upload a CSV file.'}
        </FlowNode>
        <FlowArrow />
        <FlowNode icon="arrow-from-right" title="Learns from" muted={inputs.length === 0}>
          {inputs.length === 0
            ? 'No input columns.'
            : inputs.map((column) => (
                <span key={column.name} className={styles.nodeLine}>
                  <span className={styles.mono}>{column.name}</span>
                  <span className={styles.type}>{FEATURE_TYPE_LABELS[column.type]}</span>
                </span>
              ))}
        </FlowNode>
        <FlowArrow />
        <FlowNode icon="layer-group" title="Ludwig model" highlighted={!issue}>
          Stops early after {fields.earlyStop || '…'} epochs without improving.
        </FlowNode>
        <FlowArrow />
        <FlowNode icon="bolt" title="Predicts" muted={outputs.length === 0}>
          {outputs.length === 0
            ? 'Choose what to predict.'
            : outputs.map((column) => (
                <span key={column.name}>
                  <span className={styles.mono}>{column.name}</span>: {TASK_DESCRIPTIONS[column.type] ?? FEATURE_TYPE_LABELS[column.type].toLowerCase()}
                </span>
              ))}
        </FlowNode>
      </Flow>

      {inputs.length > 0 && (
        <p className={styles.hint}>
          Once deployed, the model inputs are named like the input columns. In an inference pipeline, map to each one a Thing property with the same kind of data.
        </p>
      )}

      {!issue && <PreviewDocument title="Ludwig configuration" document={buildLudwigConfig(fields)} />}
    </PreviewPanel>
  );
};

const getPreviewStyles = (theme: GrafanaTheme2) => ({
  type: css`
    flex: none;
    font-size: ${theme.typography.bodySmall.fontSize};
    color: ${theme.colors.text.disabled};
  `,
  hint: css`
    margin: 0;
    font-size: ${theme.typography.bodySmall.fontSize};
    color: ${theme.colors.text.secondary};
  `,
});
