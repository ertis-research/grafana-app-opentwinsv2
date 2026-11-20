import React from 'react';
import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { IconButton, useStyles2 } from '@grafana/ui';

/**
 * Header of a page reached from another one (forms, model management): back button, title, an optional
 * subtitle, and actions on the right.
 */
export const PageHeader = ({ title, subtitle, backTooltip = 'Back', onBack, backDisabled = false, actions }: {
  title: string;
  subtitle?: string;
  /** Where the back button goes, e.g. "Back to inference pipelines". */
  backTooltip?: string;
  onBack: () => void;
  /** Disables the back button, e.g. while a save is in flight. */
  backDisabled?: boolean;
  actions?: React.ReactNode;
}) => {
  const styles = useStyles2(getPageHeaderStyles);
  return (
    <header className={styles.header}>
      <IconButton name="arrow-left" size="xl" aria-label={backTooltip} tooltip={backTooltip} onClick={onBack} disabled={backDisabled} />
      <div className={styles.titleBlock}>
        <h1 className={styles.title}>{title}</h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  );
};

const getPageHeaderStyles = (theme: GrafanaTheme2) => ({
  header: css`
    display: flex;
    flex-direction: row;
    flex: none;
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
  actions: css`
    display: flex;
    gap: ${theme.spacing(1)};
    align-items: center;
    margin-left: auto;
  `,
});
