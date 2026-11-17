import React, { useId } from 'react';
import { Button, IconButton, Spinner, useStyles2 } from '@grafana/ui';
import { getFormPageStyles } from './formPage.styles';

/** State a form page reads from its scene. */
export interface FormPageState {
  /** 'create' or 'edit'. */
  mode: string;
  isLoading: boolean;
}

/**
 * What a form page needs from its scene. Declared here, instead of importing the Thing form scene,
 * so shared components do not depend on pages.
 */
export interface FormPageModel<State extends FormPageState = FormPageState> {
  useState(): State;
  handleBackToList: () => void;
  handleSaveClick: () => void;
}

export interface FormPageOptions<Model extends FormPageModel<any>> {
  /** Kind of entity, e.g. "Connection": the title reads "New connection". */
  entityName: string;
  /** Sentence under the title explaining what is being created. */
  subtitle?: string;
  /** Width of the page column, in pixels. Defaults to 800. */
  maxWidth?: number;
  /**
   * Whether the form is drawn inside a panel. Defaults to true; forms that lay out their own cards
   * pass false so they are not boxed twice.
   */
  framed?: boolean;
  /** Shows the Cancel buttons next to Save. Defaults to true. */
  showCancel?: boolean;
  /** Keeps Save disabled while it returns true, e.g. until the required fields are filled. */
  isSubmitDisabled?: (state: ReturnType<Model['useState']>) => boolean;
  /** Content of the form. */
  renderForm: (model: Model) => React.ReactNode;
}

/**
 * Builds the component of a form page: header (back, title, subtitle, Save), the form and its footer.
 * Pages using it grow with their content and scroll with the browser (see BROWSER_SCROLL_ROUTES).
 */
export function createFormPage<Model extends FormPageModel<any>>(options: FormPageOptions<Model>) {
  const { entityName, subtitle, maxWidth = 800, framed = true, showCancel = true, isSubmitDisabled, renderForm } = options;
  const entityLabel = entityName.toLowerCase();

  const FormPage = ({ model }: { model: Model }) => {
    const styles = useStyles2(getFormPageStyles);
    // The header Save button lives outside the <form> and submits it through this id
    const formId = useId();
    const state = model.useState();
    const submitDisabled = isSubmitDisabled?.(state) ?? false;
    const isCreating = state.mode === 'create';
    const saveLabel = isCreating ? `Create ${entityLabel}` : 'Save changes';

    if (state.isLoading) {
      return (
        <div className={styles.container} style={{ alignItems: 'center', justifyContent: 'center' }}>
          <Spinner size="lg" />
        </div>
      );
    }

    const cancelButton = showCancel && (
      <Button variant="secondary" fill="outline" onClick={model.handleBackToList}>
        Cancel
      </Button>
    );

    return (
      <div className={styles.container}>
        <div className={styles.page} style={{ maxWidth }}>
          <header className={styles.header}>
            <IconButton name="arrow-left" size="xl" aria-label="Back" tooltip="Back" onClick={model.handleBackToList} />
            <div className={styles.titleBlock}>
              <h1 className={styles.title}>{isCreating ? `New ${entityLabel}` : `Edit ${entityLabel}`}</h1>
              {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
            </div>
            <div className={styles.headerActions}>
              {cancelButton}
              <Button type="submit" form={formId} icon="check" disabled={submitDisabled}>
                {saveLabel}
              </Button>
            </div>
          </header>

          <div className={framed ? styles.formContainer : styles.plainFormContainer}>
            <form
              id={formId}
              className={styles.formGroup}
              onSubmit={(e) => {
                e.preventDefault();
                model.handleSaveClick();
              }}
            >
              {renderForm(model)}
              <div className={styles.buttonMenu}>
                {cancelButton}
                <Button type="submit" icon="check" disabled={submitDisabled}>
                  {saveLabel}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  };
  return FormPage;
}
