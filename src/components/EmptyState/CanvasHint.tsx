import React from 'react';
import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { useStyles2 } from '@grafana/ui';

/** Props of {@link CanvasHint}. */
interface CanvasHintProps {
  /** Guidance text shown in the hint. */
  children: React.ReactNode;
  /** Optional link-styled button shown below the text. */
  learnMore?: { label: string; onClick: () => void };
}

/**
 * Hint box anchored to the bottom centre of a positioned canvas, for guidance while the canvas is empty.
 * The parent must be `position: relative` (or otherwise positioned).
 */
export function CanvasHint({ children, learnMore }: CanvasHintProps) {
  const styles = useStyles2(getStyles);
  return (
    <div className={styles.hint}>
      {children}
      {learnMore && (
        <button type="button" className={styles.link} onClick={learnMore.onClick}>
          {learnMore.label}
        </button>
      )}
    </div>
  );
}

function getStyles(theme: GrafanaTheme2) {
  return {
    hint: css`
      position: absolute;
      bottom: ${theme.spacing(2)};
      left: 50%;
      transform: translateX(-50%);
      max-width: min(620px, 80%);
      padding: ${theme.spacing(1, 2)};
      background: ${theme.colors.background.primary};
      border: 1px solid ${theme.colors.border.weak};
      border-radius: ${theme.shape.radius.default};
      color: ${theme.colors.text.secondary};
      font-size: ${theme.typography.bodySmall.fontSize};
      text-align: center;
      pointer-events: none;
      z-index: 5;
    `,
    link: css`
      display: block;
      margin: ${theme.spacing(0.5)} auto 0;
      padding: 0;
      border: none;
      background: none;
      color: ${theme.colors.text.link};
      font-size: inherit;
      cursor: pointer;
      /* The hint ignores the pointer so it never blocks the canvas; only this link is clickable */
      pointer-events: auto;
      &:hover {
        text-decoration: underline;
      }
    `,
  };
}
