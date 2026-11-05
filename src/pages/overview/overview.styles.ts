import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';

export function getOverviewStyles(theme: GrafanaTheme2) {
  const surface = theme.colors.background.secondary;
  const panelBg = theme.colors.background.primary;
  const border = theme.colors.border.weak;

  return {
    // Same look as the list/graph split views, with a second list column on the right
    wrapper: css({
      display: 'grid',
      gridTemplateColumns: '280px minmax(0, 1fr) 300px',
      gap: 16,
      width: '100%',
      height: '100%',
      minHeight: 700,
      flex: '1 1 0',
      [theme.breakpoints.down('lg')]: {
        display: 'flex',
        flexDirection: 'column',
      },
    }),
    sideColumn: css({
      display: 'flex',
      flexDirection: 'column',
      gap: 16,
      minHeight: 0,
      [theme.breakpoints.down('lg')]: { minHeight: 360 },
    }),
    graphColumn: css({
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
      minHeight: 0,
      [theme.breakpoints.down('lg')]: { minHeight: 600 },
    }),
    graphHeader: css({
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 12,
      background: surface,
      padding: '8px 16px',
      border: `1px solid ${border}`,
      borderRadius: theme.shape.radius.default,
      flexShrink: 0,
    }),
    graphTitle: css({ fontSize: 14, fontWeight: 'bold', color: theme.colors.text.primary }),
    graphSubtitle: css({ fontSize: 12, color: theme.colors.text.secondary }),
    legend: css({ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: 12, color: theme.colors.text.secondary }),
    legendItem: css({ display: 'inline-flex', alignItems: 'center', gap: 4 }),
    legendSwatch: css({ width: 10, height: 10, borderRadius: 2 }),
    canvasContainer: css({
      position: 'relative',
      flexGrow: 1,
      minHeight: 0,
      background: surface,
      border: `1px solid ${border}`,
      borderRadius: theme.shape.radius.default,
      overflow: 'hidden',
    }),
    emptyState: css({
      position: 'absolute',
      inset: 0,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      color: theme.colors.text.secondary,
      fontSize: 14,
      textAlign: 'center',
      padding: theme.spacing(4),
      pointerEvents: 'none',
    }),

    // Catalog lists
    listCard: css({
      background: surface,
      border: `1px solid ${border}`,
      borderRadius: theme.shape.radius.default,
      padding: 12,
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
      flex: '1 1 0',
      minHeight: 0,
      overflow: 'hidden',
    }),
    cardTitle: css({
      margin: 0,
      fontSize: 14,
      fontWeight: 600,
      color: theme.colors.text.primary,
      borderBottom: `1px solid ${border}`,
      paddingBottom: 8,
      display: 'flex',
      alignItems: 'center',
      gap: 6,
    }),
    scrollArea: css({
      flex: '1 1 0',
      minHeight: 0,
      overflowY: 'auto',
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
      paddingRight: 4,
    }),
    // Kept outside the card's flex flow: a full-width RadioButtonGroup would grow and push the list out
    listToolbar: css({ flexShrink: 0 }),
    listItem: css({
      // Its text clips with ellipsis, so without this the scroll area squeezes the items over each other
      flexShrink: 0,
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '6px 8px 6px 12px',
      background: panelBg,
      border: `1px solid ${border}`,
      borderRadius: theme.shape.radius.default,
      fontSize: 13,
      color: theme.colors.text.primary,
      cursor: 'pointer',
      transition: 'background 0.2s, border-color 0.2s',
      '&:hover': { background: theme.colors.action.hover },
    }),
    listItemOnCanvas: css({
      borderColor: theme.colors.primary.border,
      background: theme.colors.primary.transparent,
    }),
    listItemText: css({ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }),
    listItemPrimary: css({ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }),
    listItemSecondary: css({
      fontSize: 11,
      color: theme.colors.text.secondary,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    }),
    listStatus: css({
      fontSize: 12,
      color: theme.colors.text.secondary,
      textAlign: 'center',
      padding: 8,
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 8,
    }),

    // Graph nodes
    // At most one cell of the grid children are placed in (180px + 50px gap), so neighbours never overlap
    node: css({ minWidth: 180, maxWidth: 220 }),
    nodeTitle: css({ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }),
    nodeBody: css({
      padding: '6px 10px',
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
      fontSize: 11,
      color: theme.colors.text.secondary,
    }),
    // Twins the node belongs to, on its top-left corner
    memberDots: css({
      position: 'absolute',
      top: -6,
      left: 8,
      display: 'flex',
      gap: 3,
      zIndex: 5,
    }),
    memberDot: css({ width: 12, height: 12, borderRadius: '50%', border: `2px solid ${panelBg}` }),
    nodeStatus: css({ display: 'inline-flex', alignItems: 'center', gap: 4 }),
    nodeError: css({ color: theme.colors.error.text }),

    // Details panel
    detailsActions: css({ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }),
    entityId: css({ fontFamily: theme.typography.fontFamilyMonospace, fontSize: 12, wordBreak: 'break-all', color: theme.colors.text.secondary }),
  };
}
