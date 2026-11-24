import React, { useId } from 'react';
import { Button, Spinner, useStyles2 } from '@grafana/ui';
import { PageHeader } from 'components/PageHeader';
import { getFormPageStyles } from './formPage.styles';

/** State a form page reads from its scene. */
export interface FormPageState {
  /** 'create' or 'edit'. */
  mode: string;
  isLoading: boolean;
  /** True while the save/create request is in flight: the form is locked and the buttons show progress. */
  isSubmitting?: boolean;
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
  /** Replaces the default texts of a form that creates something other than its entity, e.g. a new version. */
  getCreateTexts?: (state: ReturnType<Model['useState']>) => { title: string; subtitle?: string; saveLabel: string; savingLabel: string } | undefined;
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
  const { entityName, subtitle, maxWidth = 800, framed = true, showCancel = true, getCreateTexts, isSubmitDisabled, renderForm } = options;
  const entityLabel = entityName.toLowerCase();

  const FormPage = ({ model }: { model: Model }) => {
    const styles = useStyles2(getFormPageStyles);
    // The header Save button lives outside the <form> and submits it through this id
    const formId = useId();
    const state = model.useState();
    const submitDisabled = isSubmitDisabled?.(state) ?? false;
    const isCreating = state.mode === 'create';
    const isSubmitting = state.isSubmitting ?? false;
    const createTexts = isCreating ? getCreateTexts?.(state) : undefined;
    const idleSaveLabel = isCreating ? (createTexts?.saveLabel ?? `Create ${entityLabel}`) : 'Save changes';
    const creatingLabel = createTexts?.savingLabel ?? `Creating ${entityLabel}…`;
    const saveLabel = isSubmitting ? (isCreating ? creatingLabel : 'Saving changes…') : idleSaveLabel;
    const saveIcon = isSubmitting ? 'spinner' : 'check';

    if (state.isLoading) {
      return (
        <div className={styles.container} style={{ alignItems: 'center', justifyContent: 'center' }}>
          <Spinner size="lg" />
        </div>
      );
    }

    const cancelButton = showCancel && (
      <Button variant="secondary" fill="outline" disabled={isSubmitting} onClick={model.handleBackToList}>
        Cancel
      </Button>
    );

    return (
      <div className={styles.container}>
        <div className={styles.page} style={{ maxWidth }}>
          <PageHeader
            title={isCreating ? (createTexts?.title ?? `New ${entityLabel}`) : `Edit ${entityLabel}`}
            subtitle={createTexts?.subtitle ?? subtitle}
            onBack={model.handleBackToList}
            backDisabled={isSubmitting}
            actions={
              <>
                {cancelButton}
                <Button type="submit" form={formId} icon={saveIcon} disabled={submitDisabled || isSubmitting}>
                  {saveLabel}
                </Button>
              </>
            }
          />

          <div className={framed ? styles.formContainer : styles.plainFormContainer}>
            <form
              id={formId}
              className={styles.formGroup}
              aria-busy={isSubmitting}
              onSubmit={(e) => {
                e.preventDefault();
                if (isSubmitting) {
                  return;
                }
                model.handleSaveClick();
              }}
            >
              {/* A disabled fieldset natively locks every input, select and button inside it */}
              <fieldset className={styles.formFields} disabled={isSubmitting}>
                {renderForm(model)}
              </fieldset>
              <div className={styles.buttonMenu}>
                {cancelButton}
                <Button type="submit" icon={saveIcon} disabled={submitDisabled || isSubmitting}>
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
