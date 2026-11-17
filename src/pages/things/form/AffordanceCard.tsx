import React, { useState } from 'react';
import { css, cx } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { IconButton, useStyles2 } from '@grafana/ui';

/**
 * Card of one element of the Thing (property, event, action, relation, subscription, rule): a header
 * with its name (or a placeholder while it has none) and the remove button, over its labelled fields.
 * Collapsible cards show a summary in the header and hide their fields until opened.
 */
export const AffordanceCard = ({ kind, name, summary, collapsible = false, defaultOpen = true, onRemove, children }: {
  /** e.g. "property": the header reads "New property" until the name is written. */
  kind: string;
  name: string;
  /** Short text after the name, e.g. what a rule does. */
  summary?: string;
  collapsible?: boolean;
  defaultOpen?: boolean;
  onRemove: () => void;
  children: React.ReactNode;
}) => {
  const styles = useStyles2(getAffordanceCardStyles);
  const [isOpen, setOpen] = useState(defaultOpen);
  const showBody = !collapsible || isOpen;

  return (
    <div className={styles.card}>
      <div className={cx(styles.header, !showBody && styles.headerCollapsed)}>
        {collapsible && (
          <IconButton
            name={isOpen ? 'angle-down' : 'angle-right'}
            aria-label={isOpen ? `Collapse ${kind}` : `Expand ${kind}`}
            aria-expanded={isOpen}
            onClick={() => setOpen(!isOpen)}
          />
        )}
        <span className={styles.titleBlock}>
          <span className={cx(styles.title, !name.trim() && styles.untitled)}>{name.trim() || `New ${kind}`}</span>
          {summary && <span className={styles.summary}>{summary}</span>}
        </span>
        <IconButton name="trash-alt" aria-label={`Remove ${kind}`} tooltip={`Remove ${kind}`} onClick={onRemove} />
      </div>
      {showBody && <div className={styles.body}>{children}</div>}
    </div>
  );
};

/** Fields side by side in a card; one per row on narrow screens. */
export const FieldGrid = ({ columns = 2, children }: { columns?: 2 | 3; children: React.ReactNode }) => {
  const styles = useStyles2(getAffordanceCardStyles);
  return <div className={columns === 3 ? styles.grid3 : styles.grid2}>{children}</div>;
};

const getAffordanceCardStyles = (theme: GrafanaTheme2) => {
  const grid = (columns: number) => css`
    display: grid;
    grid-template-columns: repeat(${columns}, minmax(0, 1fr));
    gap: ${theme.spacing(1.5)};
    align-items: start;
    ${theme.breakpoints.down('md')} {
      grid-template-columns: minmax(0, 1fr);
    }
  `;
  return {
    card: css`
      border: 1px solid ${theme.colors.border.medium};
      border-left: 3px solid ${theme.colors.primary.border};
      border-radius: ${theme.shape.radius.default};
      background: ${theme.colors.background.secondary};
    `,
    header: css`
      display: flex;
      align-items: center;
      gap: ${theme.spacing(1)};
      padding: ${theme.spacing(1, 1, 1, 2)};
      border-bottom: 1px solid ${theme.colors.border.weak};
    `,
    headerCollapsed: css`
      border-bottom: none;
    `,
    titleBlock: css`
      display: flex;
      align-items: baseline;
      gap: ${theme.spacing(1)};
      flex: 1 1 auto;
      min-width: 0;
    `,
    summary: css`
      color: ${theme.colors.text.secondary};
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-width: 0;
    `,
    title: css`
      flex: none;
      max-width: 60%;
      font-family: ${theme.typography.fontFamilyMonospace};
      font-weight: ${theme.typography.fontWeightMedium};
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    `,
    untitled: css`
      font-family: inherit;
      font-style: italic;
      color: ${theme.colors.text.disabled};
    `,
    body: css`
      display: flex;
      flex-direction: column;
      gap: ${theme.spacing(1.5)};
      padding: ${theme.spacing(2)};
    `,
    grid2: grid(2),
    grid3: grid(3),
  };
};
