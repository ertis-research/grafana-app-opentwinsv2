import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';

export const getStyles = (theme: GrafanaTheme2) => {
  return {
    container: css`
      display: flex;
      flex-grow: 1;
      width: 100%;
      height: calc(100vh - 130px);
      min-height: 500px;
      background-color: ${theme.colors.background.primary};
      border: 1px solid ${theme.colors.border.weak};
      border-radius: ${theme.shape.radius.default};
      overflow: hidden;
    `,
    editorColumn: css`
      flex: 3;
      position: relative;
      height: 100%;
      min-height: 0;
      border-right: 1px solid ${theme.colors.border.weak};
    `,
    sidebarWrapper: css`
      flex: 1;
      position: relative; /* Essential for positioning the floating panel */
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
      overflow: visible; /* Let the floating panel break out */
    `,
    /* Floating Panel positioned exactly to the left of the sidebar */
    floatingDetailsPanel: css`
      position: absolute;
      right: 100%; /* Anchors to the left edge of the sidebar */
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
      justify-content: space-between;
      align-items: center;
      margin-bottom: ${theme.spacing(2)};
      padding-bottom: ${theme.spacing(2)};
      border-bottom: 1px solid ${theme.colors.border.weak};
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
      gap: ${theme.spacing(1)};
      overflow-y: auto;
      padding-right: ${theme.spacing(1)};
      flex-grow: 1;
    `,
    loadMoreContainer: css`
      display: flex;
      justify-content: center;
      padding: ${theme.spacing(2)} 0;
    `,
    selectedCard: css`
      border-color: ${theme.colors.primary.border};
      box-shadow: 0 0 0 1px ${theme.colors.primary.border};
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
    `
  };
};
