import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';

export const getGraphCanvasStyles = (theme: GrafanaTheme2) => ({
  stats: css`
    position: absolute;
    bottom: 12px;
    left: 12px;
    padding: 4px 8px;
    background: ${theme.colors.background.primary}CC;
    border: 1px solid ${theme.colors.border.weak};
    border-radius: 4px;
    pointer-events: none;
    z-index: 10;
  `,
  statsText: css`
    font-size: 11px;
    color: ${theme.colors.text.secondary};
    font-family: monospace;
  `,
});
