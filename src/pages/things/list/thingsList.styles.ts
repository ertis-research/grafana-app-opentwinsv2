import { GrafanaTheme2 } from '@grafana/data';
import { css } from '@emotion/css';

export function getThingListStyles(theme: GrafanaTheme2) {
  const surface = theme.colors.background.secondary;
  const panelBg = theme.colors.background.primary;
  const textPrimary = theme.colors.text.primary;
  const textSecondary = theme.colors.text.secondary;
  const border = theme.colors.border.weak;
  const primaryMain = theme.colors.primary.main;
  const hoverBg = theme.colors.action.hover;
  const selectedBg = theme.colors.primary.transparent; 

  return {
    container: css`
      display: flex;
      flex-direction: column;
      gap: 16px;
      height: 100%;
    `,
    headerBar: css`
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;
      graphHeader: css;
      background: ${surface};
      padding: 12px 16px;
      border: 1px solid ${border};
      border-radius: ${theme.shape.radius.default};
         
    `,
    searchContainer: css`
      flex: 1;
      display: flex;
      min-width: 300px;
      max-width: 800px;
    `,
    headerActions: css`
      display: flex;
      gap: 12px;
      align-items: center;
    `,

    // === SMALLER CARDS GRID ===
    grid: css`
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); 
      gap: 12px; 
      width: 100%;
    `,
    card: css`
      position: relative;
      background: ${surface};
      border: 1px solid ${border};
      border-radius: ${theme.shape.radius.default};
      overflow: hidden;
      display: flex;
      flex-direction: column;
      cursor: pointer; 
      transition: transform 0.2s, box-shadow 0.2s, border-color 0.2s;
      user-select: none; 

      &:hover {
        transform: translateY(-4px);
        box-shadow: ${theme.shadows.z2};
        border-color: ${primaryMain};
      }
    `,
    cardSelectable: css`
      /* Makes it obvious we are in selection mode */
      &:hover {
        background: ${theme.colors.action.hover};
      }
    `,
    cardSelected: css`
      border: 2px solid ${primaryMain};
      background: ${selectedBg};
      box-shadow: 0 0 8px ${theme.colors.primary.transparent};
      transform: translateY(-2px);
      &:hover {
        background: ${selectedBg};
      }
    `,
    
    // Checkmark indicator for selection mode
    selectionIndicator: css`
      position: absolute;
      top: 8px;
      left: 8px;
      width: 20px;
      height: 20px;
      border-radius: 4px;
      border: 2px solid ${theme.colors.border.strong};
      background: ${theme.colors.background.primary};
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 2;
      transition: all 0.2s;
    `,
    selectionIndicatorActive: css`
      background: ${primaryMain};
      border-color: ${primaryMain};
      color: ${theme.colors.primary.contrastText};
      font-weight: bold;
      font-size: 12px;
    `,

    checkboxWrapper: css`
      flex-shrink: 0;
      margin-left: 16px;
      display: flex;
      align-items: center;
      font-size: 30px !important;
      & label, 
      & label span {
        font-size: 30px !important;
        line-height: 1.2 !important;
      }
    `,

    // Over the top-right corner of the image; the selection checkmark takes the top-left one
    cardBadge: css`
      position: absolute;
      top: 6px;
      right: 6px;
      z-index: 1;
    `,

    cardImage: css`
      width: 100%;
      height: 80px; 
      object-fit: cover;
      background: ${theme.colors.background.canvas};
      border-bottom: 1px solid ${border};
    `,
    cardImagePlaceholder: css`
      width: 100%;
      height: 80px; 
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, ${theme.colors.background.secondary}, ${hoverBg});
      color: ${textSecondary};
      font-size: 24px;
      border-bottom: 1px solid ${border};
    `,
    cardContent: css`
      padding: 10px;
      display: flex;
      flex-direction: column;
      flex-grow: 1;
      gap: 6px;
    `,
    cardTitle: css`
      margin: 0;
      font-size: 13px;
      font-weight: 600;
      color: ${textPrimary};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    `,
    cardDesc: css`
      margin: 0;
      font-size: 11px;
      color: ${textSecondary};
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    `,
    cardTags: css`
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      margin-top: auto;
      padding-top: 8px;
    `,
    tag: css`
      padding: 2px 6px;
      border: 1px solid ${border};
      border-radius: 10px;
      font-size: 9px;
      background: ${panelBg};
      color: ${textPrimary};
    `,
    cardActions: css`
      display: flex;
      padding: 8px;
      background: ${panelBg};
      border-top: 1px solid ${border};
    `,

    paginationContainer: css`
      display: flex;
      justify-content: flex-end;
      align-items: center;
      gap: 16px;
      padding-bottom: 8px;
      
      @media (max-width: 768px) {
        justify-content: center;
      }
    `,
    paginationText: css`
      font-size: 13px;
      color: ${textPrimary};
    `,
    totalCount: css`
      color: ${textSecondary};
      font-size: 12px;
      margin-left: 4px;
    `,
  };
}
