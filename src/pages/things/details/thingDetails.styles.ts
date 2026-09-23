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
  const textWarn = theme.colors.warning;

  return {
    container: css`
      display: flex;
      flex-direction: column;
      box-sizing: border-box;
      gap: 16px;
      flex: 1 1 0%;
      min-width: 0;
      min-height: 0; /* Link 1: Forces container to respect parent bounds */
      height: 100%;  /* Good fallback for Grafana's Scene system */
    `,
    headerBar: css`
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;
      min-width: 0;
      graphHeader: css;
      background: ${surface};
      padding: 12px 16px;
      border: 1px solid ${border};
      border-radius: ${theme.shape.radius.default};
    `,

    // === DETAILS VIEW (VERTICAL MENU LAYOUT) ===
    detailsLayout: css`
      display: flex;
      flex-direction: row;
      gap: 24px;
      flex: 1 1 0;
      min-height: 0; /* Link 2: Stops the row from expanding to fit long content */
      min-width: 0;

      & > div:last-child {
        flex: 1 1 0% !important;
        height: 100%;
        overflow: auto;
      }

      @media (max-width: 768px) {
        flex-direction: column;
      }
    `,
    verticalMenu: css`
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 220px;
      min-height: 0;
      overflow: auto;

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
      border-radius: ${theme.shape.radius.default};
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
      flex: 1 1 0%;
      min-height: 0; /* Link 3: The final boundary before the scrollable content */
      min-width: 0;
      
      background: ${surface};
      border: 1px solid ${border};
      border-radius: ${theme.shape.radius.default};
      padding: 24px;

      margin
      
      /* This makes this specific div the scrolling frame */
      overflow-y: auto; 
      
      /* If you want the content inside to be flexed, keep these, 
        otherwise they can be removed */
      display: flex;
      flex-direction: column;
      gap: 16px;

      & > div{
        flex: 1 1 0%;
      }
    `,
    dataCard: css`
      background: ${panelBg};
      border: 1px solid ${border};
      border-radius: ${theme.shape.radius.default};
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      flex: 1 1 0;
    `,
    noFlex: css`
      flex: none !important;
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
      border-radius: ${theme.shape.radius.default};
      border: 1px solid ${border};
      font-family: monospace;
      font-size: 12px;
      color: ${textPrimary};
      overflow: auto;
      white-space: pre-wrap;
      margin: 0;
      min-height: 100px;
      flex: 1 1 0;
      height: calc(min(100%, 300px));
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
      overflow: auto;

      & > div {
        align-self: start;
      }
    `,
    eventPropertyBox: css`
      display: flex;
      justify-content: space-between;
      background: ${theme.colors.background.canvas};
      padding: 8px 12px;
      border-radius: ${theme.shape.radius.default};
      border: 1px solid ${border};
      font-size: 12px;
    `,
    reactFlowContainer: css`
      width: 100%;
      height: 600px;
      background: ${theme.colors.background.canvas};
      border: 1px solid ${border};
      border-radius: ${theme.shape.radius.default};
    `,
    valueHighlight: css`
      color: ${theme.colors.success.text};
      font-weight: bold;
    `,
    innerScroll: css`
      display: flex;
      flex-direction: column;
      flex: 1 1 0%;
      overflow-y: auto;
      min-height: 0;
      height: 100%;
      gap: 16px;
    `,
    propertiesHeader: css`
      display: flex;
      flex-direction: row;
      justify-content: space-between;
      flex: 0 !important;
    `,
    metadataWrapper: css`
      display: flex:
      flex-direction: row;
      gap: 5px;
      color: ${textSecondary};
    `,
    updatingWarning: css`
      color: ${textWarn};
      font-weight: bold;
    `
  };
}
