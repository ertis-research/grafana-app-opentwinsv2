import { GrafanaTheme2 } from '@grafana/data';
import { css } from '@emotion/css';

export function getThingFormStyles(theme: GrafanaTheme2) {
  const surface = theme.colors.background.secondary;
  const panelBg = theme.colors.background.primary;
  const textPrimary = theme.colors.text.primary;
  const border = theme.colors.border.weak;
  const primaryMain = theme.colors.primary.main;
  const hoverBg = theme.colors.action.hover;

  return {
    container: css`
      display: flex;
      flex-direction: column;
      gap: 24px;
      padding: 16px;
      height: 100%;
      min-height: 700px;
    `,
    headerBar: css`
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;
      padding-bottom: 16px;
      border-bottom: 1px solid ${border};
    `,
    formContainer: css`
      max-width: 600px;
      margin: 0 auto;
      width: 100%;
      background: ${surface};
      border: 1px solid ${border};
      border-radius: ${theme.shape.radius.default};
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      flex: 1 1 0px;
    `,
    formGroup: css`
      display: flex;
      flex-direction: column;
      gap: 6px;
      flex: 1 1 0;
    `,
    label: css`
      font-size: 13px;
      font-weight: 500;
      color: ${textPrimary};
    `,
    primaryBtn: css`
      background: ${primaryMain};
      color: ${theme.colors.primary.contrastText};
      padding: 8px 16px;
      border-radius: ${theme.shape.radius.default};
      cursor: pointer;
      font-size: 13px;
      font-weight: 500;
      border: none;
      transition: background 0.2s;
      &:hover { background: ${theme.colors.primary.shade}; }
    `,
    secondaryBtn: css`
      background: ${panelBg};
      color: ${textPrimary};
      padding: 8px 16px;
      border-radius: ${theme.shape.radius.default};
      border: 1px solid ${border};
      cursor: pointer;
      font-size: 13px;
      &:hover { background: ${hoverBg}; }
    `,
  };
}
