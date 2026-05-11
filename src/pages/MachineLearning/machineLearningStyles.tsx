import { GrafanaTheme2 } from '@grafana/data';
import { css } from '@emotion/css';

export function getStyles(theme: GrafanaTheme2) {
  return {
    wrapper: css`
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 24px;
      width: 100%;
      height: 100%;
      background: ${theme.colors.background.primary};
      color: ${theme.colors.text.primary};
      box-sizing: border-box;
    `,
    title: css`
      margin: 0;
      font-size: 20px;
      font-weight: 700;
    `,
  };
}

