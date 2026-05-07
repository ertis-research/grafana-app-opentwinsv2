import { GrafanaTheme2 } from '@grafana/data';
import { css } from '@emotion/css';

export function getThingDetailsStyles(theme: GrafanaTheme2) {
  const surface = theme.colors.background.secondary;
  const panelBg = theme.colors.background.primary;
  const textPrimary = theme.colors.text.primary;
  const textSecondary = theme.colors.text.secondary;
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
    secondaryBtn: css`
      background: ${panelBg};
      color: ${textPrimary};
      padding: 8px 16px;
      border-radius: ${theme.shape.borderRadius(1)};
      border: 1px solid ${border};
      cursor: pointer;
      font-size: 13px;
      &:hover {
        background: ${hoverBg};
      }
    `,

    // === DETAILS VIEW (VERTICAL MENU LAYOUT) ===
    detailsLayout: css`
      display: flex;
      flex-direction: row;
      gap: 24px;
      height: 100%;
      min-height: 600px;

      /* Responsive: On mobile, stack vertically */
      @media (max-width: 768px) {
        flex-direction: column;
      }
    `,
    verticalMenu: css`
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 220px;
      flex-shrink: 0;

      /* Responsive: On mobile, make it a scrollable horizontal row */
      @media (max-width: 768px) {
        flex-direction: row;
        overflow-x: auto;
        padding-bottom: 8px;
        min-width: auto;
      }
    `,
    menuItem: css`
      background: ${surface};
      color: ${textSecondary};
      padding: 12px 16px;
      border-radius: ${theme.shape.borderRadius(1)};
      border: 1px solid transparent;
      cursor: pointer;
      font-size: 14px;
      font-weight: 500;
      text-align: left;
      transition: all 0.2s;
      white-space: nowrap;

      &:hover {
        background: ${hoverBg};
        color: ${textPrimary};
      }
    `,
    menuItemActive: css`
      background: ${theme.colors.primary.transparent};
      color: ${primaryMain};
      border-color: ${primaryMain};
      font-weight: 600;
    `,
    detailsContent: css`
      flex-grow: 1;
      background: ${surface};
      border: 1px solid ${border};
      border-radius: ${theme.shape.borderRadius(2)};
      padding: 24px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 16px;
    `,
    dataCard: css`
      background: ${panelBg};
      border: 1px solid ${border};
      border-radius: ${theme.shape.borderRadius(1)};
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    `,
    dataHeader: css`
      font-size: 14px;
      font-weight: 600;
      color: ${primaryMain};
      border-bottom: 1px solid ${border};
      padding-bottom: 8px;
      margin-bottom: 8px;
    `,
    codeBlock: css`
      background: ${theme.colors.background.canvas};
      padding: 12px;
      border-radius: ${theme.shape.borderRadius(1)};
      border: 1px solid ${border};
      font-family: monospace;
      font-size: 12px;
      color: ${textPrimary};
      overflow-x: auto;
      white-space: pre-wrap;
      margin: 0;
    `,
    badge: css`
      display: inline-block;
      padding: 2px 8px;
      background: ${hoverBg};
      border-radius: 12px;
      font-size: 11px;
      font-family: monospace;
      color: ${textSecondary};
      border: 1px solid ${border};
    `,
    // === NEW STYLES FOR EVENTS AND GRAPH ===
    eventGrid: css`
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 16px;
    `,
    eventPropertyBox: css`
      display: flex;
      justify-content: space-between;
      background: ${theme.colors.background.canvas};
      padding: 8px 12px;
      border-radius: ${theme.shape.borderRadius(1)};
      border: 1px solid ${border};
      font-size: 12px;
    `,
    reactFlowContainer: css`
      width: 100%;
      height: 500px;
      background: ${theme.colors.background.canvas};
      border: 1px solid ${border};
      border-radius: ${theme.shape.borderRadius(1)};
    `,
    valueHighlight: css`
      color: ${theme.colors.success.text};
      font-weight: bold;
    `
  };
}
