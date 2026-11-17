import React from 'react';
import { cx } from '@emotion/css';
import { Icon, IconName, useStyles2 } from '@grafana/ui';
import { getFormLayoutStyles } from './formLayout.styles';

/**
 * Preview panel: what is being created, a chip summarizing it, its content and, while the form is
 * incomplete, what is missing (the submit button is disabled meanwhile, so no "ready" message).
 */
export const PreviewPanel = ({ eyebrow, name, emptyName, chip, issue, children }: {
  eyebrow: string;
  name: string;
  emptyName: string;
  chip?: { icon: IconName; text: string };
  issue: string | null;
  children: React.ReactNode;
}) => {
  const styles = useStyles2(getFormLayoutStyles);
  return (
    <aside className={styles.panel} aria-label={eyebrow}>
      <div className={styles.panelHeader}>
        <span className={styles.eyebrow}>{eyebrow}</span>
        <span className={cx(styles.panelName, !name && styles.muted)}>{name || emptyName}</span>
        {chip && (
          <span className={styles.chip}>
            <Icon name={chip.icon} size="sm" />
            {chip.text}
          </span>
        )}
      </div>
      {children}
      {issue && (
        <div className={styles.issue}>
          <Icon name="info-circle" />
          <span>{issue}</span>
        </div>
      )}
    </aside>
  );
};

/** Vertical flow of the preview: nodes joined by arrows. */
export const Flow = ({ children }: { children: React.ReactNode }) => {
  const styles = useStyles2(getFormLayoutStyles);
  return <div className={styles.flow}>{children}</div>;
};

export const FlowNode = ({ icon, title, muted = false, highlighted = false, children }: {
  icon: IconName;
  title: string;
  muted?: boolean;
  highlighted?: boolean;
  children?: React.ReactNode;
}) => {
  const styles = useStyles2(getFormLayoutStyles);
  return (
    <div className={cx(styles.node, muted && styles.nodeMuted, highlighted && styles.nodeHighlighted)}>
      <div className={styles.nodeTitle}>
        <Icon name={icon} />
        <span className={styles.ellipsis} title={title}>{title}</span>
      </div>
      {children && <div className={styles.nodeBody}>{children}</div>}
    </div>
  );
};

export const FlowArrow = () => {
  const styles = useStyles2(getFormLayoutStyles);
  return (
    <div className={styles.arrow} aria-hidden>
      <Icon name="arrow-down" />
    </div>
  );
};

/** Collapsible document of the preview, e.g. the Thing Description that will be sent. */
export const PreviewDocument = ({ title, document }: { title: string; document: unknown }) => {
  const styles = useStyles2(getFormLayoutStyles);
  return (
    <details className={styles.documentDetails}>
      <summary className={styles.documentSummary}>{title}</summary>
      <pre className={styles.documentCode}>{JSON.stringify(document, null, 2)}</pre>
    </details>
  );
};
