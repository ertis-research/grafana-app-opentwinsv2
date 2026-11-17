import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';

export const getFormPageStyles = (theme: GrafanaTheme2) => ({
  // Grows with its content: form pages scroll with the browser (see BROWSER_SCROLL_ROUTES)
  container: css`
    display: flex;
    flex-direction: column;
    padding: ${theme.spacing(2, 2, 6)};
  `,
  page: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(3)};
    width: 100%;
    margin: 0 auto;
  `,
  header: css`
    display: flex;
    align-items: flex-start;
    gap: ${theme.spacing(1.5)};
    flex-wrap: wrap;
  `,
  titleBlock: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(0.5)};
    flex: 1 1 280px;
    min-width: 0;
  `,
  title: css`
    margin: 0;
    font-size: ${theme.typography.h3.fontSize};
    font-weight: ${theme.typography.fontWeightMedium};
    line-height: ${theme.typography.h3.lineHeight};
    letter-spacing: -0.01em;
  `,
  subtitle: css`
    margin: 0;
    color: ${theme.colors.text.secondary};
  `,
  headerActions: css`
    display: flex;
    gap: ${theme.spacing(1)};
    align-items: center;
    margin-left: auto;
  `,
  formContainer: css`
    width: 100%;
    background: ${theme.colors.background.secondary};
    border: 1px solid ${theme.colors.border.weak};
    border-radius: ${theme.shape.radius.default};
    padding: ${theme.spacing(3)};
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(2)};
  `,
  plainFormContainer: css`
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(2)};
  `,
  formGroup: css`
    display: flex;
    flex-direction: column;
    gap: 6px;
  `,
  buttonMenu: css`
    display: flex;
    justify-content: flex-end;
    gap: ${theme.spacing(1)};
    margin-top: ${theme.spacing(2)};
    padding-top: ${theme.spacing(2)};
    border-top: 1px solid ${theme.colors.border.weak};
    ${theme.breakpoints.down(350)} {
      flex-direction: column;
    }
  `,
});
