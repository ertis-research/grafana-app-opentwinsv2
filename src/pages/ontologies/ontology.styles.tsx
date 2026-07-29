import { GrafanaTheme2 } from '@grafana/data';
import { css } from '@emotion/css';

// ---------------------------------------------------------------------------
// Theme Layout & Styles
// ---------------------------------------------------------------------------
export function getStyles(theme: GrafanaTheme2) {
  const surface = theme.colors.background.secondary;
  const textPrimary = theme.colors.text.primary;
  const border = theme.colors.border.weak;
  
  return {
    uploadCard: css`
      background: ${surface};
      border: 1px solid ${border};
      border-radius: ${theme.shape.radius.default};
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      flex: 1 1 0px;
    `,
    cardTitle: css`
      margin: 0;
      font-size: 14px;
      color: ${textPrimary};
      font-weight: 600;
      border-bottom: 1px solid ${border};
      padding-bottom: 8px;
    `,
    uploadFormGroup: css`
      display: flex;
      flex-direction: column;
      gap: 8px;
    `};
}

