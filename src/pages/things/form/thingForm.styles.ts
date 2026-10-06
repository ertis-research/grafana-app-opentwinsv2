import { GrafanaTheme2 } from '@grafana/data';
import { css } from '@emotion/css';

export function getThingFormStyles(theme: GrafanaTheme2) {
  const surface = theme.colors.background.secondary;
  const panelBg = theme.colors.background.primary;
  const textPrimary = theme.colors.text.primary;
  const textSecondary = theme.colors.text.disabled;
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
      min-height: 0;
      flex: 1 1 0;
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
      min-height: auto !important;
    `,
    formGroup: css`
      display: flex;
      flex-direction: column;
      gap: 6px;
      flex: 1 1 auto;
      min-height: 0;
      justify-content: space-between;

      > div{
         
        padding-right: 10px;
      }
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
    selectorContainer: css`
      display: flex;
      flex-direction: row-reverse;
      background-color: ${panelBg};
      border: 1px solid ${border};
      border-radius: 2px;
      padding: 2px;
      max-width: 80%;
      width: fit-content;
      align-self: center;
      overflow-x: auto;
      gap: 2px;
    `,
    selectorElement: css`
      padding-left: 20px;
      padding-right: 20px;
      font-size: ${theme.typography.size.md};
      cursor: pointer;
      text-align: center;
      display: flex;
      justify-content: center;
      width: fit-content;
      flex-shrink: 0;
      color: ${textSecondary};
    `,
    activeTab: css`
      background-color: ${surface};
      color: ${textPrimary}
    `,
    selectorLabel: css`
      white-space: nowrap;
    `,
    buttonMenu: css`
      display: flex;
      gap: 12px;
      margin-top: 16px;
      flex-shrink: 0;

      ${theme.breakpoints.down(350)}{
        flex-direction: column;
      }
    `
  };
}
