import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';

/** Styles of the view of a model: summary, lifecycle steps, tabs and their cards. */
export const getModelViewStyles = (theme: GrafanaTheme2) => ({
  // ---- Summary
  overview: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(1.5)};
    width: 100%;
    /* Same as the tab content: the app's min-height: 0 on divs would let the rows overlap */
    & > * {
      flex-shrink: 0;
    }
  `,
  overviewTop: css`
    display: flex;
    align-items: center;
    gap: ${theme.spacing(1.5)};
    flex-wrap: wrap;
  `,
  modelName: css`
    margin: 0;
    font-size: ${theme.typography.h4.fontSize};
    font-weight: ${theme.typography.fontWeightMedium};
    word-break: break-all;
  `,
  overviewActions: css`
    display: flex;
    align-items: center;
    gap: ${theme.spacing(1)};
    margin-left: auto;
    flex-wrap: wrap;
  `,
  versionSelect: css`
    width: 230px;
  `,
  stageDescription: css`
    margin: 0;
    overflow-wrap: anywhere;
    color: ${theme.colors.text.secondary};
  `,
  note: css`
    margin: 0;
    color: ${theme.colors.warning.text};
    font-size: ${theme.typography.bodySmall.fontSize};
    /* Errors carry long URLs and image references with no spaces */
    overflow-wrap: anywhere;
  `,
  facts: css`
    display: flex;
    flex-wrap: wrap;
    gap: ${theme.spacing(0.5, 2)};
    font-size: ${theme.typography.bodySmall.fontSize};
    color: ${theme.colors.text.secondary};
  `,

  deployError: css`
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: ${theme.spacing(0.5)};
    min-width: 0;
  `,
  log: css`
    align-self: stretch;
    max-height: 300px;
    overflow: auto;
    margin: 0;
    padding: ${theme.spacing(1)};
    font-size: ${theme.typography.bodySmall.fontSize};
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    background: ${theme.colors.background.secondary};
    border: 1px solid ${theme.colors.border.weak};
    border-radius: ${theme.shape.radius.default};
  `,

  // ---- Training logs
  logsBody: css`
    align-self: stretch;
    max-height: 360px;
    overflow: auto;
    margin: 0;
    padding: ${theme.spacing(1)};
    font-family: ${theme.typography.fontFamilyMonospace};
    font-size: ${theme.typography.bodySmall.fontSize};
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    background: ${theme.colors.background.canvas};
    border: 1px solid ${theme.colors.border.weak};
    border-radius: ${theme.shape.radius.default};
  `,
  logsContent: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(1)};
    margin-top: ${theme.spacing(1)};
  `,
  errorLine: css`
    margin: 0;
    color: ${theme.colors.error.text};
    font-size: ${theme.typography.bodySmall.fontSize};
    overflow-wrap: anywhere;
  `,

  // ---- Lifecycle steps
  steps: css`
    display: flex;
    align-items: center;
    gap: ${theme.spacing(1)};
    flex-wrap: wrap;
  `,
  step: css`
    display: flex;
    align-items: center;
    gap: ${theme.spacing(0.75)};
    font-size: ${theme.typography.bodySmall.fontSize};
    color: ${theme.colors.text.secondary};
  `,
  stepDot: css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    border: 2px solid ${theme.colors.border.medium};
    flex: none;
  `,
  stepDone: css`
    color: ${theme.colors.text.primary};
    & > span:first-child {
      border-color: ${theme.colors.success.border};
      background: ${theme.colors.success.transparent};
      color: ${theme.colors.success.text};
    }
  `,
  stepCurrent: css`
    color: ${theme.colors.text.primary};
    font-weight: ${theme.typography.fontWeightMedium};
    & > span:first-child {
      border-color: ${theme.colors.primary.border};
      background: ${theme.colors.primary.transparent};
      color: ${theme.colors.primary.text};
    }
  `,
  stepFailed: css`
    color: ${theme.colors.error.text};
    & > span:first-child {
      border-color: ${theme.colors.error.border};
      background: ${theme.colors.error.transparent};
      color: ${theme.colors.error.text};
    }
  `,
  stepLine: css`
    width: 28px;
    height: 2px;
    background: ${theme.colors.border.medium};
    flex: none;
  `,
  stepLineDone: css`
    background: ${theme.colors.success.border};
  `,

  // ---- Tabs
  tabs: css`
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
  `,
  nothingToShow: css`
    margin: ${theme.spacing(2)};
  `,
  tabContent: css`
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    padding: ${theme.spacing(2)};
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(2)};
    /*
     * The app sets min-height: 0 on every div, which lets flex items shrink below their content in this
     * scrolling column and pile up on each other; the cards keep their height and the column scrolls.
     */
    & > * {
      flex-shrink: 0;
    }
  `,
  card: css`
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    gap: ${theme.spacing(1.5)};
    padding: ${theme.spacing(2)};
    background: ${theme.colors.background.primary};
    border: 1px solid ${theme.colors.border.weak};
    border-radius: ${theme.shape.radius.default};
    & > * {
      flex-shrink: 0;
    }
  `,
  cardHeader: css`
    display: flex;
    align-items: center;
    gap: ${theme.spacing(1)};
    flex-wrap: wrap;
  `,
  cardTitle: css`
    margin: 0;
    font-size: ${theme.typography.h5.fontSize};
    font-weight: ${theme.typography.fontWeightMedium};
  `,
  cardHint: css`
    margin: 0;
    color: ${theme.colors.text.secondary};
  `,
  grid2: css`
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: ${theme.spacing(2)};
    ${theme.breakpoints.down('lg')} {
      grid-template-columns: minmax(0, 1fr);
    }
  `,

  // ---- Data
  chips: css`
    display: flex;
    flex-wrap: wrap;
    gap: ${theme.spacing(1)};
  `,
  chip: css`
    display: inline-flex;
    align-items: center;
    gap: ${theme.spacing(0.75)};
    padding: ${theme.spacing(0.5, 1)};
    border: 1px solid ${theme.colors.border.medium};
    border-radius: ${theme.shape.radius.default};
    background: ${theme.colors.background.secondary};
  `,
  chipName: css`
    font-family: ${theme.typography.fontFamilyMonospace};
  `,
  chipType: css`
    font-size: ${theme.typography.bodySmall.fontSize};
    color: ${theme.colors.text.secondary};
  `,
  keyValues: css`
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr);
    gap: ${theme.spacing(0.75, 2)};
    margin: 0;
    dt {
      color: ${theme.colors.text.secondary};
    }
    dd {
      margin: 0;
      font-family: ${theme.typography.fontFamilyMonospace};
      word-break: break-all;
    }
  `,
  table: css`
    width: 100%;
    border-collapse: collapse;
    th,
    td {
      padding: ${theme.spacing(0.75, 1)};
      border-bottom: 1px solid ${theme.colors.border.weak};
      text-align: left;
    }
    th {
      color: ${theme.colors.text.secondary};
      font-weight: ${theme.typography.fontWeightMedium};
    }
    td:last-child,
    th:last-child {
      text-align: right;
      font-family: ${theme.typography.fontFamilyMonospace};
    }
    tr:last-child td {
      border-bottom: none;
    }
  `,
  mono: css`
    font-family: ${theme.typography.fontFamilyMonospace};
    word-break: break-all;
  `,
  muted: css`
    color: ${theme.colors.text.secondary};
  `,
  emptyState: css`
    padding: ${theme.spacing(2)};
    border: 1px dashed ${theme.colors.border.medium};
    border-radius: ${theme.shape.radius.default};
    color: ${theme.colors.text.secondary};
  `,
  row: css`
    display: flex;
    align-items: center;
    gap: ${theme.spacing(1)};
    flex-wrap: wrap;
  `,
  grow: css`
    flex: 1 1 200px;
    min-width: 0;
  `,
  confidenceBar: css`
    height: 6px;
    border-radius: 3px;
    background: ${theme.colors.background.secondary};
    overflow: hidden;
    & > div {
      height: 100%;
      background: ${theme.colors.primary.main};
    }
  `,
});

/** Badge colors of the stages and statuses. */
export const toneColor = (tone: 'info' | 'success' | 'warning' | 'error') =>
  (({ info: 'blue', success: 'green', warning: 'orange', error: 'red' }) as const)[tone];
