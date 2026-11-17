import React from 'react';
import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { RadioButtonGroup, useStyles2 } from '@grafana/ui';

/** How a guided form is being filled: with its fields or as the whole JSON document. */
export type FormInputMode = 'form' | 'json';

const MODE_OPTIONS: Array<{ label: string; value: FormInputMode; icon: 'list-ul' | 'brackets-curly' }> = [
  { label: 'Form', value: 'form', icon: 'list-ul' },
  { label: 'JSON', value: 'json', icon: 'brackets-curly' },
];

/** Form | JSON selector, with a line explaining the current mode. */
export const ModeSwitch = ({ mode, onChange, formHint, jsonHint }: {
  mode: FormInputMode;
  onChange: (mode: FormInputMode) => void;
  formHint: string;
  jsonHint: string;
}) => {
  const styles = useStyles2(getStyles);
  return (
    <div className={styles.bar}>
      <RadioButtonGroup options={MODE_OPTIONS} value={mode} onChange={onChange} />
      <span className={styles.hint}>{mode === 'form' ? formHint : jsonHint}</span>
    </div>
  );
};

const getStyles = (theme: GrafanaTheme2) => ({
  bar: css`
    display: flex;
    align-items: center;
    gap: ${theme.spacing(2)};
    flex-wrap: wrap;
  `,
  hint: css`
    color: ${theme.colors.text.secondary};
  `,
});
