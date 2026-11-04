import React from 'react';
import { Icon, IconName, useStyles2 } from '@grafana/ui';
import { getThingDetailsStyles } from '../thingDetails.styles';

interface TabHeaderProps {
  icon: IconName;
  title: string;
  /** One line telling what the tab shows, for users new to WoT terms. */
  subtitle: string;
  /** Number of elements listed, when the tab is a list. */
  count?: number;
  /** Buttons on the right (add, view mode...). */
  actions?: React.ReactNode;
}

/** Header shared by the tabs of the Thing details page. */
export const TabHeader = ({ icon, title, subtitle, count, actions }: TabHeaderProps) => {
  const styles = useStyles2(getThingDetailsStyles);
  return (
    <div className={styles.tabHeader}>
      <div className={styles.tabHeaderIcon}>
        <Icon name={icon} size="lg" />
      </div>
      <div className={styles.tabHeaderText}>
        <h3 className={styles.tabHeaderTitle}>
          {title}
          {count !== undefined && <span className={styles.tabHeaderCount}>{count}</span>}
        </h3>
        <span className={styles.tabHeaderSubtitle}>{subtitle}</span>
      </div>
      {actions && <div className={styles.tabHeaderActions}>{actions}</div>}
    </div>
  );
};

interface TabEmptyStateProps {
  icon: IconName;
  title: string;
  /** What these elements are for and how they get here. */
  message: string;
  /** Call to action, e.g. a button that adds the first element. */
  action?: React.ReactNode;
}

/** Placeholder shown by a tab when the Thing has nothing of its kind yet. */
export const TabEmptyState = ({ icon, title, message, action }: TabEmptyStateProps) => {
  const styles = useStyles2(getThingDetailsStyles);
  return (
    <div className={styles.emptyState}>
      <div className={styles.emptyStateIcon}>
        <Icon name={icon} size="xxl" />
      </div>
      <div className={styles.emptyStateTitle}>{title}</div>
      <p className={styles.emptyStateMessage}>{message}</p>
      {action}
    </div>
  );
};
