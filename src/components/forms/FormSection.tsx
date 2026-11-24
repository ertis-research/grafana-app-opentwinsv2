import React from 'react';
import { useStyles2 } from '@grafana/ui';
import { getFormLayoutStyles } from './formLayout.styles';

/** Card of a form step: numbered badge, title and description over its fields. */
export const FormSection = ({ step, title, description, children }: {
  step: number;
  title: React.ReactNode;
  description: React.ReactNode;
  children: React.ReactNode;
}) => {
  const styles = useStyles2(getFormLayoutStyles);
  return (
    <section className={styles.section}>
      <div className={styles.sectionHeader}>
        <span className={styles.stepBadge}>{step}</span>
        <div className={styles.sectionTitleBlock}>
          <h3 className={styles.sectionTitle}>{title}</h3>
          <p className={styles.sectionDescription}>{description}</p>
        </div>
      </div>
      <div className={styles.sectionBody}>{children}</div>
    </section>
  );
};
