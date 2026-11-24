import React from 'react';
import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { Icon, IconName, useStyles2 } from '@grafana/ui';

/** Props of {@link EmptyStateIcon}. */
interface EmptyStateIconProps {
  /** Icon shown inside the circle. */
  icon: IconName;
}

/**
 * Icon in a circle centred over its positioned parent, shown when a canvas has nothing to display.
 * The parent must be `position: relative` (or otherwise positioned).
 */
export function EmptyStateIcon({ icon }: EmptyStateIconProps) {
  const styles = useStyles2(getStyles);
  return (
    <div className={styles.container}>
      <div className={styles.circle}>
        <Icon name={icon} size="xxxl" />
      </div>
    </div>
  );
}

function getStyles(theme: GrafanaTheme2) {
  return {
    container: css({
      position: 'absolute',
      inset: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }),
    circle: css({
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 128,
      height: 128,
      borderRadius: '50%',
      // The canvases using it are background.secondary, so the circle uses primary to stand out
      background: theme.colors.background.primary,
      border: `1px solid ${theme.colors.border.weak}`,
      color: theme.colors.text.disabled,
    }),
  };
}
