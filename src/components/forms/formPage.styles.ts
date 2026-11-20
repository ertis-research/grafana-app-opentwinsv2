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
  // Resets the browser look of <fieldset>, used only to disable the form while it is submitted
  formFields: css`
    border: 0;
    padding: 0;
    margin: 0;
    min-width: 0;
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
