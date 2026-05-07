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
    searchContainer: css`
      flex: 1;
      min-width: 250px;
      max-width: 400px;
    `,

    // === SMALLER CARDS GRID ===
    grid: css`
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: 16px;
      width: 100%;
    `,
    card: css`
      background: ${surface};
      border: 1px solid ${border};
      border-radius: ${theme.shape.borderRadius(2)};
      overflow: hidden;
      display: flex;
      flex-direction: column;
      transition: transform 0.2s, box-shadow 0.2s;
      &:hover {
        transform: translateY(-4px);
        box-shadow: ${theme.shadows.z2};
        border-color: ${primaryMain};
      }
    `,
    cardImage: css`
      width: 100%;
      height: 100px;
      object-fit: cover;
      background: ${theme.colors.background.canvas};
      border-bottom: 1px solid ${border};
    `,
    cardImagePlaceholder: css`
      width: 100%;
      height: 100px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, ${theme.colors.background.secondary}, ${hoverBg});
      color: ${textSecondary};
      font-size: 32px;
      border-bottom: 1px solid ${border};
    `,
    cardContent: css`
      padding: 12px;
      display: flex;
      flex-direction: column;
      flex-grow: 1;
      gap: 6px;
    `,
    cardTitle: css`
      margin: 0;
      font-size: 14px;
      font-weight: 600;
      color: ${textPrimary};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    `,
    cardDesc: css`
      margin: 0;
      font-size: 12px;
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
      font-size: 10px;
      background: ${panelBg};
      color: ${textPrimary};
    `,
    cardActions: css`
      display: flex;
      justify-content: space-between;
      padding: 8px 12px;
      background: ${panelBg};
      border-top: 1px solid ${border};
      gap: 8px;
    `,

    // === COMUNES VISTA LISTA ===
    inputField: css`
      background: ${panelBg};
      border: 1px solid ${border};
      color: ${textPrimary};
      padding: 8px 12px;
      border-radius: ${theme.shape.borderRadius(1)};
      font-size: 13px;
      outline: none;
      width: 100%;
      box-sizing: border-box;
      &:focus { border-color: ${primaryMain}; }
    `,
    primaryBtn: css`
      background: ${primaryMain};
      color: ${theme.colors.primary.contrastText};
      padding: 8px 16px;
      border-radius: ${theme.shape.borderRadius(1)};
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
      border-radius: ${theme.shape.borderRadius(1)};
      border: 1px solid ${border};
      cursor: pointer;
      font-size: 13px;
      &:hover { background: ${hoverBg}; }
    `,
    smallBtn: css`
      background: ${panelBg};
      color: ${textPrimary};
      padding: 6px 10px;
      border-radius: ${theme.shape.borderRadius(1)};
      border: 1px solid ${border};
      cursor: pointer;
      font-size: 12px;
      flex: 1;
      text-align: center;
      &:hover { background: ${hoverBg}; border-color: ${primaryMain}; color: ${primaryMain}; }
    `,
    smallDangerBtn: css`
      background: ${theme.colors.error.transparent};
      color: ${theme.colors.error.text};
      padding: 6px 10px;
      border-radius: ${theme.shape.borderRadius(1)};
      border: 1px solid ${theme.colors.error.border};
      cursor: pointer;
      font-size: 12px;
      flex: 1;
      text-align: center;
      &:hover { background: ${theme.colors.error.main}; color: white; }
    `,

    // === PAGINATION ===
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
