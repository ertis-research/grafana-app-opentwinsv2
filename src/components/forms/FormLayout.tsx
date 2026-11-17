import React from 'react';
import { useStyles2 } from '@grafana/ui';
import { getFormLayoutStyles } from './formLayout.styles';

/** Two columns: the form sections and, beside them (below on narrow screens), the preview. */
export const FormLayout = ({ preview, children }: { preview: React.ReactNode; children: React.ReactNode }) => {
  const styles = useStyles2(getFormLayoutStyles);
  return (
    <div className={styles.layout}>
      <div className={styles.sections}>{children}</div>
      <div className={styles.previewColumn}>{preview}</div>
    </div>
  );
};
