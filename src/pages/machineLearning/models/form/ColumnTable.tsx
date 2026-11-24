import React from 'react';
import { css, cx } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { Combobox, ComboboxOption, RadioButtonGroup, useStyles2 } from '@grafana/ui';
import { ColumnFields, ColumnRole, FEATURE_TYPE_LABELS, FEATURE_TYPES, FeatureType, OUTPUT_FEATURE_TYPES, TASK_DESCRIPTIONS } from './trainingPayload';

const ROLE_OPTIONS: Array<{ label: string; value: ColumnRole; description: string }> = [
  { label: 'Input', value: 'input', description: 'The model learns from this column.' },
  { label: 'Predict', value: 'output', description: 'The model learns to predict this column.' },
  { label: 'Ignore', value: 'ignore', description: 'The column is not used.' },
];

const TYPE_OPTIONS: Array<ComboboxOption<FeatureType>> = FEATURE_TYPES.map((type) => ({ label: FEATURE_TYPE_LABELS[type], value: type }));

/** Note under a column: why it does not work as it is set (warning), or what it means (info). */
function columnNote(column: ColumnFields): { kind: 'warning' | 'info'; text: string } | undefined {
  if (column.locked) {
    return { kind: 'info', text: 'Fixed by the previous versions of this model.' };
  }
  if (column.role === 'output') {
    return OUTPUT_FEATURE_TYPES.includes(column.type)
      ? { kind: 'info', text: `The model will learn to ${TASK_DESCRIPTIONS[column.type]}.` }
      : { kind: 'warning', text: 'Only numbers, yes/no values and categories can be predicted here.' };
  }
  if (column.role === 'ignore' && column.looksLikeIdentifier) {
    return {
      kind: 'info',
      text: 'Ignored by default: every row has a different value, like an id or a name, so the model would only memorize it. Use it as input if it means something.',
    };
  }
  return undefined;
}

/** Every column of the CSV: what it is used for and the kind of data it holds. */
export const ColumnTable = ({ columns, onChange }: { columns: ColumnFields[]; onChange: (index: number, changes: Partial<ColumnFields>) => void }) => {
  const styles = useStyles2(getColumnTableStyles);
  return (
    <div className={styles.table} role="table" aria-label="Columns of the training data">
      <div className={cx(styles.row, styles.headerRow)} role="row">
        <span role="columnheader">Column</span>
        <span role="columnheader">Use as</span>
        <span role="columnheader">Kind of data</span>
      </div>
      {columns.map((column, index) => {
        const note = columnNote(column);
        return (
          <div key={column.name} className={cx(styles.row, column.role === 'ignore' && styles.ignored)} role="row">
            <div className={styles.columnName} role="cell">
              <span className={styles.name}>{column.name}</span>
              {column.samples.length > 0 && <span className={styles.samples}>e.g. {column.samples.join(', ')}</span>}
            </div>
            <div role="cell">
              <RadioButtonGroup size="sm" options={ROLE_OPTIONS} value={column.role} disabled={column.locked} onChange={(role) => onChange(index, { role })} />
            </div>
            <div role="cell" className={styles.typeCell}>
              <Combobox options={TYPE_OPTIONS} value={column.type} disabled={column.locked} onChange={(option) => onChange(index, { type: option.value })} />
              {column.type !== column.inferredType && <span className={styles.samples}>Detected: {FEATURE_TYPE_LABELS[column.inferredType]}</span>}
            </div>
            {note && (
              <span className={note.kind === 'warning' ? styles.warning : styles.info} role="cell">
                {note.text}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
};

const getColumnTableStyles = (theme: GrafanaTheme2) => ({
  table: css`
    display: flex;
    flex-direction: column;
    border: 1px solid ${theme.colors.border.weak};
    border-radius: ${theme.shape.radius.default};
  `,
  row: css`
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto 150px;
    gap: ${theme.spacing(1, 2)};
    align-items: center;
    padding: ${theme.spacing(1, 1.5)};
    border-bottom: 1px solid ${theme.colors.border.weak};
    &:last-child {
      border-bottom: none;
    }
    ${theme.breakpoints.down('md')} {
      grid-template-columns: minmax(0, 1fr);
    }
  `,
  headerRow: css`
    background: ${theme.colors.background.secondary};
    font-size: ${theme.typography.bodySmall.fontSize};
    color: ${theme.colors.text.secondary};
    ${theme.breakpoints.down('md')} {
      display: none;
    }
  `,
  ignored: css`
    & > [role='cell']:not(:last-child) {
      opacity: 0.6;
    }
  `,
  columnName: css`
    display: flex;
    flex-direction: column;
    min-width: 0;
  `,
  name: css`
    font-family: ${theme.typography.fontFamilyMonospace};
    font-weight: ${theme.typography.fontWeightMedium};
    overflow: hidden;
    text-overflow: ellipsis;
  `,
  samples: css`
    font-size: ${theme.typography.bodySmall.fontSize};
    color: ${theme.colors.text.disabled};
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  `,
  typeCell: css`
    display: flex;
    flex-direction: column;
    gap: 2px;
  `,
  warning: css`
    grid-column: 1 / -1;
    font-size: ${theme.typography.bodySmall.fontSize};
    color: ${theme.colors.warning.text};
  `,
  info: css`
    grid-column: 1 / -1;
    font-size: ${theme.typography.bodySmall.fontSize};
    color: ${theme.colors.text.secondary};
  `,
});
