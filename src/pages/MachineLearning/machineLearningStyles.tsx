import { GrafanaTheme2 } from '@grafana/data';
import { css } from '@emotion/css';


export function getStyles(theme: GrafanaTheme2) {

  return {
    title: css`
      margin: 0;
      font-size: 20px;
      font-weight: 700;
    `,
    wrapper: css`
      padding: ${theme.spacing(3)};
      background: ${theme.colors.background.secondary};
      border-radius: ${theme.shape.radius.default};
    `,
    topHeader: css`
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: ${theme.spacing(4)};
    `,
    statusBadge: css`
      padding: 8px 16px;
      border-radius: 20px;
      background: ${theme.colors.background.primary};
      border: 1px solid ${theme.colors.border.strong};
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: bold;
    `,
    sectionContainer: css`
      background: ${theme.colors.background.primary};
      border: 1px solid ${theme.colors.border.weak};
      border-radius: ${theme.shape.radius.default};
      padding: ${theme.spacing(3)};
      margin-bottom: ${theme.spacing(4)};
    `,
    sectionHeader: css`
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 20px;
      font-weight: 500;
      color: ${theme.colors.primary.text};
      margin-bottom: ${theme.spacing(1)};
      padding-bottom: ${theme.spacing(1)};
      border-bottom: 2px solid ${theme.colors.primary.border};
    `,
    prettyBox: css`
      margin-top: ${theme.spacing(2)};
      padding: ${theme.spacing(3)};
      background: ${theme.colors.background.secondary};
      border-radius: ${theme.shape.radius.default};
      border-left: 4px solid ${theme.colors.primary.main};
    `,
    rawLogBox: css`
      margin-top: ${theme.spacing(2)};
      padding: ${theme.spacing(2)};
      background: #1e1e1e;
      color: #4af626;
      font-family: monospace;
      white-space: pre-wrap;
      font-size: 12px;
      border-radius: 4px;
    `,
    flexRow: css`
      display: flex;
      justify-content: space-between;
      align-items: center;
    `,
  };
}
