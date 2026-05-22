import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';

export const getStyles = (theme: GrafanaTheme2) => {
  return {
    // NUEVO: Envoltorio principal de toda la página
    pageWrapper: css`
      display: flex;
      flex-direction: column;
      gap: ${theme.spacing(2)};
      height: calc(100vh - 130px);
      min-height: 500px;
    `,
    // NUEVO: Header superior basado en tu diseño
    topHeader: css`
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: ${theme.colors.background.secondary};
      padding: 12px 16px;
      border: 1px solid ${theme.colors.border.weak};
      border-radius: ${theme.shape.radius.default};
    `,
    headerLeft: css`
      display: flex;
      align-items: center;
      gap: ${theme.spacing(2)};
      flex: 1;
    `,
    headerRight: css`
      display: flex;
      align-items: center;
      gap: ${theme.spacing(1)};
    `,
    // Container del canvas y la barra lateral (ajustado para que flexione en altura)
    container: css`
      display: flex;
      flex-grow: 1;
      width: 100%;
      min-height: 0;
      background-color: ${theme.colors.background.primary};
      border: 1px solid ${theme.colors.border.weak};
      border-radius: ${theme.shape.radius.default};
      overflow: hidden;
    `,
    editorColumn: css`
      flex: 4;
      position: relative;
      height: 100%;
      min-height: 0;
      border-right: 1px solid ${theme.colors.border.weak};
    `,
    sidebarWrapper: css`
      flex: 1;
      position: relative;
      min-width: 350px;
      max-width: 450px;
      display: flex;
      height: 100%;
    `,
    sidebarColumn: css`
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
      min-height: 0;
      padding: ${theme.spacing(2)};
      background-color: ${theme.colors.background.secondary};
      overflow: visible;
    `,
    floatingDetailsPanel: css`
      position: absolute;
      right: 100%;
      top: 0;
      width: 350px;
      height: 100%;
      background-color: ${theme.colors.background.primary};
      border-left: 1px solid ${theme.colors.border.weak};
      border-right: 1px solid ${theme.colors.border.strong};
      box-shadow: -5px 0 15px rgba(0, 0, 0, 0.1);
      padding: ${theme.spacing(2)};
      z-index: 10;
      display: flex;
      flex-direction: column;
      overflow-y: auto;
    `,
    panelHeader: css`
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: ${theme.spacing(2)};
      border-bottom: 1px solid ${theme.colors.border.weak};
      padding-bottom: ${theme.spacing(1)};
    `,
    sidebarHeader: css`
      display: flex;
      flex-direction: column;
      gap: ${theme.spacing(1)};
      margin-bottom: ${theme.spacing(2)};
    `,
    searchContainer: css`
      margin-bottom: ${theme.spacing(2)};
    `,
    thingsListContainer: css`
      display: flex;
      flex-direction: column;
      flex-grow: 1;
      min-height: 0;
    `,
    thingsList: css`
      display: flex;
      flex-direction: column;
      gap: ${theme.spacing(0.5)};
      overflow-y: auto;
      padding-right: ${theme.spacing(1)};
      flex-grow: 1;
    `,
    // NUEVO: Diseño moderno y compacto para los elementos de la lista
    compactThingItem: css`
      display: flex;
      flex-direction: column;
      padding: ${theme.spacing(1)} ${theme.spacing(1.5)};
      background: ${theme.colors.background.primary};
      border: 1px solid transparent;
      border-radius: ${theme.shape.radius.default};
      cursor: pointer;
      transition: all 0.2s ease;

      &:hover {
        border-color: ${theme.colors.border.strong};
        background: ${theme.colors.background.secondary};
      }
    `,
    compactThingItemSelected: css`
      border-color: ${theme.colors.primary.border};
      background: ${theme.colors.background.secondary};
      box-shadow: inset 3px 0 0 ${theme.colors.primary.main};
    `,
    thingTitle: css`
      font-weight: ${theme.typography.fontWeightMedium};
      color: ${theme.colors.text.primary};
      font-size: ${theme.typography.size.sm};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    `,
    thingId: css`
      font-size: ${theme.typography.size.xs};
      color: ${theme.colors.text.secondary};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-top: 2px;
    `,
    loadMoreContainer: css`
      display: flex;
      justify-content: center;
      padding: ${theme.spacing(2)} 0;
    `,
    detailSection: css`
      margin-bottom: ${theme.spacing(2)};
      color: ${theme.colors.text.secondary};
      
      strong {
        color: ${theme.colors.text.primary};
        display: block;
        margin-bottom: ${theme.spacing(0.5)};
      }
    `,
    codeBlock: css`
      background-color: ${theme.colors.background.secondary};
      padding: ${theme.spacing(1)};
      border-radius: ${theme.shape.radius.default};
      font-family: monospace;
      font-size: ${theme.typography.size.sm};
      white-space: pre-wrap;
      word-wrap: break-word;
    `,
    modalForm: css`
      display: flex;
      flex-direction: column;
      gap: ${theme.spacing(2)};
      padding: ${theme.spacing(2)} 0;
    `,
    modalHelpText: css`
      color: ${theme.colors.text.secondary};
      font-size: ${theme.typography.size.sm};
      margin-top: ${theme.spacing(0.5)};
    `
  };
};
