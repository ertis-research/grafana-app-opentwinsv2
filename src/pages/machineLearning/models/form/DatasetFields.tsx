import React, { useState } from 'react';
import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { Alert, Button, FileDropzone, Icon, useStyles2 } from '@grafana/ui';
import { DatasetSummary, summarizeCsv } from './trainingPayload';

/** Rows of the data preview table. */
const PREVIEW_ROWS = 5;

/**
 * Upload of the training CSV: a drop zone until a file is chosen, then its name, size and first rows.
 * The file is read in the browser only to show it and deduce the column types; kMLOps receives it whole.
 */
export const DatasetFields = ({ dataset, onLoad, onClear }: {
  dataset: DatasetSummary | null;
  onLoad: (file: File, dataset: DatasetSummary) => void;
  onClear: () => void;
}) => {
  const styles = useStyles2(getDatasetStyles);
  const [loadError, setLoadError] = useState<string>();

  const loadFile = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    try {
      onLoad(file, summarizeCsv(file.name, await file.text()));
      setLoadError(undefined);
    } catch (error) {
      setLoadError(`${file.name} cannot be used: ${(error as Error).message}`);
    }
  };

  if (!dataset) {
    return (
      <>
        <FileDropzone
          options={{ accept: { 'text/csv': ['.csv'] }, multiple: false, onDrop: (files: File[]) => loadFile(files[0]) }}
          fileListRenderer={() => null}
        >
          <div className={styles.dropzone}>
            <Icon name="upload" size="xl" />
            <span>Drop a CSV file here, or click to choose one</span>
            <span className={styles.hint}>One row per example, with the column names in the first row.</span>
          </div>
        </FileDropzone>
        {loadError && <Alert severity="error" title={loadError} />}
      </>
    );
  }

  return (
    <div className={styles.loaded}>
      <div className={styles.fileBar}>
        <Icon name="file-alt" />
        <span className={styles.fileName}>{dataset.fileName}</span>
        <span className={styles.hint}>
          {dataset.rowCount} rows · {dataset.columns.length} columns
        </span>
        <Button variant="secondary" fill="text" size="sm" icon="times" onClick={onClear}>
          Choose another file
        </Button>
      </div>
      <div className={styles.tableScroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              {dataset.columns.map((column) => (
                <th key={column}>{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dataset.sampleRows.slice(0, PREVIEW_ROWS).map((row, rowIndex) => (
              <tr key={rowIndex}>
                {dataset.columns.map((column, index) => (
                  <td key={column}>{row[index] ?? ''}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const getDatasetStyles = (theme: GrafanaTheme2) => ({
  dropzone: css`
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: ${theme.spacing(1)};
    padding: ${theme.spacing(3)};
    text-align: center;
  `,
  hint: css`
    font-size: ${theme.typography.bodySmall.fontSize};
    color: ${theme.colors.text.secondary};
  `,
  loaded: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(1)};
  `,
  fileBar: css`
    display: flex;
    align-items: center;
    gap: ${theme.spacing(1)};
    flex-wrap: wrap;
  `,
  fileName: css`
    font-weight: ${theme.typography.fontWeightMedium};
  `,
  tableScroll: css`
    overflow-x: auto;
    border: 1px solid ${theme.colors.border.weak};
    border-radius: ${theme.shape.radius.default};
  `,
  table: css`
    width: 100%;
    border-collapse: collapse;
    font-size: ${theme.typography.bodySmall.fontSize};
    th,
    td {
      padding: ${theme.spacing(0.5, 1)};
      border-bottom: 1px solid ${theme.colors.border.weak};
      text-align: left;
      white-space: nowrap;
      max-width: 220px;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    th {
      font-family: ${theme.typography.fontFamilyMonospace};
      background: ${theme.colors.background.secondary};
    }
    tr:last-child td {
      border-bottom: none;
    }
  `,
});
