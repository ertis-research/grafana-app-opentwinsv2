import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';

/** Styles shared by the guided forms, including their editable rows and the preview texts. */
export const getFormLayoutStyles = (theme: GrafanaTheme2) => ({
  layout: css`
    display: grid;
    grid-template-columns: minmax(0, 1fr) 340px;
    gap: ${theme.spacing(3)};
    align-items: start;
    ${theme.breakpoints.down('lg')} {
      grid-template-columns: minmax(0, 1fr);
    }
  `,
  sections: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(2)};
    min-width: 0;
  `,
  previewColumn: css`
    position: sticky;
    top: ${theme.spacing(2)};
    min-width: 0;
    ${theme.breakpoints.down('lg')} {
      position: static;
    }
  `,
  section: css`
    background: ${theme.colors.background.primary};
    border: 1px solid ${theme.colors.border.weak};
    border-radius: ${theme.shape.radius.default};
    padding: ${theme.spacing(2.5, 3)};
  `,
  sectionHeader: css`
    display: flex;
    gap: ${theme.spacing(1.5)};
    align-items: flex-start;
    margin-bottom: ${theme.spacing(2.5)};
  `,
  stepBadge: css`
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: ${theme.colors.primary.transparent};
    color: ${theme.colors.primary.text};
    font-weight: ${theme.typography.fontWeightBold};
  `,
  sectionTitleBlock: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(0.25)};
    min-width: 0;
  `,
  sectionTitle: css`
    margin: 0;
    font-size: ${theme.typography.h5.fontSize};
  `,
  sectionDescription: css`
    margin: 0;
    color: ${theme.colors.text.secondary};
  `,
  sectionBody: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(2)};
  `,
  emptyState: css`
    display: flex;
    align-items: center;
    gap: ${theme.spacing(1.5)};
    padding: ${theme.spacing(2)};
    border: 1px dashed ${theme.colors.border.medium};
    border-radius: ${theme.shape.radius.default};
    color: ${theme.colors.text.secondary};
  `,
  /** Stack of editable rows with the add button below. */
  rows: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(1)};
  `,
  row: css`
    display: flex;
    align-items: center;
    gap: ${theme.spacing(1)};
    ${theme.breakpoints.down('sm')} {
      flex-wrap: wrap;
    }
  `,
  rowInput: css`
    flex: 1 1 0;
    min-width: 0;
    ${theme.breakpoints.down('sm')} {
      flex-basis: 100%;
    }
  `,
  rowArrow: css`
    flex: none;
    color: ${theme.colors.text.secondary};
  `,
  panel: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(2)};
    padding: ${theme.spacing(2)};
    background: ${theme.colors.background.primary};
    border: 1px solid ${theme.colors.border.weak};
    border-radius: ${theme.shape.radius.default};
  `,
  panelHeader: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(0.5)};
  `,
  eyebrow: css`
    font-size: ${theme.typography.bodySmall.fontSize};
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: ${theme.colors.text.secondary};
  `,
  panelName: css`
    font-size: ${theme.typography.h5.fontSize};
    font-weight: ${theme.typography.fontWeightMedium};
    word-break: break-all;
  `,
  muted: css`
    color: ${theme.colors.text.disabled};
    font-style: italic;
  `,
  chip: css`
    display: inline-flex;
    align-items: center;
    gap: ${theme.spacing(0.5)};
    align-self: flex-start;
    padding: ${theme.spacing(0.25, 1)};
    border-radius: ${theme.shape.radius.pill};
    background: ${theme.colors.primary.transparent};
    color: ${theme.colors.primary.text};
    font-size: ${theme.typography.bodySmall.fontSize};
  `,
  flow: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(0.5)};
  `,
  node: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(0.5)};
    padding: ${theme.spacing(1, 1.5)};
    border: 1px solid ${theme.colors.border.medium};
    border-radius: ${theme.shape.radius.default};
    background: ${theme.colors.background.secondary};
  `,
  nodeMuted: css`
    border-style: dashed;
    color: ${theme.colors.text.disabled};
    background: transparent;
  `,
  nodeHighlighted: css`
    border-color: ${theme.colors.primary.border};
    background: ${theme.colors.primary.transparent};
  `,
  nodeTitle: css`
    display: flex;
    align-items: center;
    gap: ${theme.spacing(1)};
    font-weight: ${theme.typography.fontWeightMedium};
    min-width: 0;
  `,
  nodeBody: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(0.25)};
    padding-left: ${theme.spacing(3)};
    color: ${theme.colors.text.secondary};
    min-width: 0;
  `,
  /** One "a → b" line inside a preview node. */
  nodeLine: css`
    display: flex;
    align-items: center;
    gap: ${theme.spacing(0.75)};
    min-width: 0;
  `,
  mono: css`
    font-family: ${theme.typography.fontFamilyMonospace};
    font-size: ${theme.typography.bodySmall.fontSize};
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  `,
  ellipsis: css`
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  `,
  arrow: css`
    display: flex;
    justify-content: center;
    color: ${theme.colors.text.disabled};
  `,
  documentDetails: css`
    border-top: 1px solid ${theme.colors.border.weak};
    padding-top: ${theme.spacing(1)};
  `,
  documentSummary: css`
    cursor: pointer;
    color: ${theme.colors.text.secondary};
    font-size: ${theme.typography.bodySmall.fontSize};
  `,
  documentCode: css`
    margin: ${theme.spacing(1, 0, 0)};
    max-height: 360px;
    overflow: auto;
    font-size: ${theme.typography.bodySmall.fontSize};
  `,
  issue: css`
    display: flex;
    align-items: flex-start;
    gap: ${theme.spacing(1)};
    padding: ${theme.spacing(1, 1.5)};
    border-radius: ${theme.shape.radius.default};
    font-size: ${theme.typography.bodySmall.fontSize};
    background: ${theme.colors.warning.transparent};
    color: ${theme.colors.warning.text};
  `,
});
