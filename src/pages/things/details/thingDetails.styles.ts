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
    // Single compact row: back button + title/id on the left, icon-only actions on the right
    headerBar: css`
      flex: none;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: ${theme.spacing(2)};
      min-width: 0;
      background: ${surface};
      /* Same height (58px) and side padding as the bar of the Things/Connections lists, so both bars line up */
      box-sizing: border-box;
      min-height: 58px;
      padding: 0 16px;
      border: 1px solid ${border};
      border-radius: ${theme.shape.radius.default};
    `,
    headerMain: css`
      display: flex;
      align-items: center;
      gap: ${theme.spacing(1.5)};
      min-width: 0;
      flex: 1 1 auto;
    `,
    headerText: css`
      display: flex;
      flex-direction: column;
      gap: ${theme.spacing(0.5)};
      min-width: 0;
    `,
    headerTitle: css`
      margin: 0;
      font-size: ${theme.typography.h4.fontSize};
      line-height: 1.25;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    `,
    headerId: css`
      color: ${textSecondary};
      font-family: ${theme.typography.fontFamilyMonospace};
      font-size: ${theme.typography.bodySmall.fontSize};
      line-height: 1.3;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    `,
    headerActions: css`
      display: flex;
      align-items: center;
      gap: ${theme.spacing(1)};
      flex: none;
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
    // === TAB HEADER AND EMPTY STATE (TabLayout) ===
    tabHeader: css`
      flex: none !important;
      display: flex;
      align-items: center;
      gap: 12px;
      padding-bottom: 12px;
      border-bottom: 1px solid ${border};
    `,
    tabHeaderIcon: css`
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: 40px;
      height: 40px;
      border-radius: ${theme.shape.radius.default};
      background: ${theme.colors.primary.transparent};
      color: ${theme.colors.primary.text};
    `,
    tabHeaderText: css`
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      flex: 1;
    `,
    tabHeaderTitle: css`
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0;
      font-size: ${theme.typography.h4.fontSize};
    `,
    tabHeaderCount: css`
      padding: 0 8px;
      border-radius: 10px;
      background: ${hoverBg};
      color: ${textSecondary};
      font-size: 12px;
      font-weight: 500;
      line-height: 20px;
    `,
    tabHeaderSubtitle: css`
      color: ${textSecondary};
      font-size: 13px;
    `,
    tabHeaderActions: css`
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    `,
    emptyState: css`
      flex: none !important;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      padding: 40px 24px;
      text-align: center;
      border: 1px dashed ${theme.colors.border.medium};
      border-radius: ${theme.shape.radius.default};
      background: ${panelBg};
    `,
    emptyStateIcon: css`
      display: flex;
      align-items: center;
      justify-content: center;
      width: 72px;
      height: 72px;
      margin-bottom: 4px;
      border-radius: 50%;
      background: ${surface};
      color: ${textSecondary};
    `,
    emptyStateTitle: css`
      font-size: ${theme.typography.h5.fontSize};
      font-weight: ${theme.typography.fontWeightMedium};
      color: ${textPrimary};
    `,
    emptyStateMessage: css`
      max-width: 460px;
      margin: 0 0 8px;
      color: ${textSecondary};
      font-size: 13px;
    `,
    /** JSON schema inside a card: as tall as its content, scrolling past a limit. */
    schemaBlock: css`
      margin: 4px 0 0;
      padding: 8px 12px;
      max-height: 240px;
      overflow: auto;
      background: ${theme.colors.background.canvas};
      border: 1px solid ${border};
      border-radius: ${theme.shape.radius.default};
      font-family: ${theme.typography.fontFamilyMonospace};
      font-size: 12px;
      color: ${textPrimary};
      white-space: pre-wrap;
    `,
    // === OVERVIEW: bar to save the changes made in the graph ===
    draftBar: css`
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-width: 520px;
    `,
    draftBarRow: css`
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 6px 8px 6px 12px;
      background: ${panelBg};
      border: 1px solid ${theme.colors.warning.border};
      border-radius: ${theme.shape.radius.default};
      box-shadow: ${theme.shadows.z2};
      color: ${textPrimary};

      & > svg {
        color: ${theme.colors.warning.text};
      }
      & > span {
        margin-right: 8px;
      }
    `,
    // === RELATIONS: one row per link, "rel → target" ===
    // A shared grid (rows are subgrids) so every target starts at the same x, whatever the rel length
    relationList: css`
      flex: none !important;
      display: grid;
      grid-template-columns: fit-content(30%) auto minmax(0, 1fr) auto;
      background: ${panelBg};
      border: 1px solid ${border};
      border-radius: ${theme.shape.radius.default};
      overflow: hidden;
    `,
    relationRow: css`
      display: grid;
      grid-column: 1 / -1;
      grid-template-columns: subgrid;
      align-items: center;
      column-gap: 12px;
      padding: 10px 12px;
      min-width: 0;
      transition: background 0.15s;

      & + & {
        border-top: 1px solid ${border};
      }
      &:hover {
        background: ${hoverBg};
      }
    `,
    relationRel: css`
      justify-self: start;
      max-width: 100%;
      padding: 2px 10px;
      border-radius: 12px;
      background: ${theme.colors.primary.transparent};
      color: ${theme.colors.primary.text};
      font-family: ${theme.typography.fontFamilyMonospace};
      font-size: 12px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    `,
    relationArrow: css`
      flex-shrink: 0;
      color: ${textSecondary};
    `,
    relationTarget: css`
      display: flex;
      align-items: center;
      gap: 10px;
      flex: 1;
      min-width: 0;
      padding: 4px 8px;
      margin: -4px -8px;
      border-radius: ${theme.shape.radius.default};
      color: ${textPrimary};

      a&:hover {
        color: ${textPrimary};
        background: ${theme.colors.action.selected};
      }
      a&:hover .relation-open-icon {
        opacity: 1;
      }
    `,
    relationTargetIcon: css`
      flex-shrink: 0;
      color: ${textSecondary};
    `,
    relationTargetText: css`
      display: flex;
      flex-direction: column;
      min-width: 0;
    `,
    relationTargetTitle: css`
      font-weight: ${theme.typography.fontWeightMedium};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    `,
    relationTargetId: css`
      color: ${textSecondary};
      font-family: ${theme.typography.fontFamilyMonospace};
      font-size: 11px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    `,
    relationOpenIcon: css`
      flex-shrink: 0;
      margin-left: auto;
      color: ${textSecondary};
      opacity: 0;
      transition: opacity 0.15s;
    `,
    relationActions: css`
      display: flex;
      flex-shrink: 0;
      gap: 4px;
    `,
    dataHeaderWithActions: css`
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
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
    compactDescription: css`
      flex: none !important;
      display: flex;
      align-items: baseline;
      gap: 12px;
      padding: 6px 12px;
      /* Long descriptions scroll inside instead of pushing the graph down */
      max-height: 4.5em;
      overflow-y: auto;
      font-size: 13px;
      line-height: 1.4;
      color: ${textPrimary};
      background: ${panelBg};
      border: 1px solid ${border};
      border-radius: ${theme.shape.radius.default};
    `,
    compactDescriptionLabel: css`
      flex-shrink: 0;
      font-weight: 600;
      color: ${primaryMain};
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
