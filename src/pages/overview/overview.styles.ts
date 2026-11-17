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
    nodeStatus: css({ display: 'inline-flex', alignItems: 'center', gap: 4 }),
    nodeError: css({ color: theme.colors.error.text }),
    statusOnColor: css({ color: 'white', fontSize: 11, fontWeight: 600 }),

    // Twin boxes: the React Flow node is sized by the layout, so the box fills it
    twinBoxRoot: css({ width: '100%', height: '100%' }),
    // Over the coloured header of a reference card, next to its kind bubble
    goToBoxButton: css({
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      marginTop: 4,
      border: 'none',
      color: 'white',
      cursor: 'pointer',
      '&:hover': { background: 'rgba(255,255,255,0.45)' },
    }),
    // Controls layer of a twin box: it fills the box but only its buttons and resize strips take the pointer
    twinBoxControls: css({
      position: 'relative',
      width: '100%',
      height: '100%',
      pointerEvents: 'none',
      '& .nodrag, & button, & .react-flow__resize-control': { pointerEvents: 'auto' },
    }),
    // Resize strips of a twin box: invisible, only the cursor (set by React Flow) and a hint on hover tell them apart
    twinBoxResizeArea: css({
      '&&': { zIndex: 1 },
      '&&:hover': { background: theme.colors.primary.transparent },
    }),
    twinBox: css({
      width: '100%',
      height: '100%',
      minWidth: 260,
      border: '2px solid',
      borderRadius: theme.shape.radius.default,
      // Translucent, so the cards inside stand out and nested boxes get a darker tone
      background: theme.isDark ? 'rgba(224, 117, 45, 0.10)' : 'rgba(224, 117, 45, 0.05)',
      overflow: 'hidden',
      transition: 'box-shadow 0.2s, opacity 0.2s',
    }),
    twinBoxSelected: css({ background: theme.colors.primary.transparent }),
    twinBoxHeader: css({
      padding: '8px 12px',
      color: 'white',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      gap: 2,
      boxSizing: 'border-box',
      overflow: 'hidden',
    }),
    twinBoxHeaderLine: css({ display: 'flex', alignItems: 'center', gap: 12, overflow: 'hidden', whiteSpace: 'nowrap' }),

    // Details panel
    detailsTopActions: css({ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }),
    detailsActions: css({ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }),
    // Kind and types, id and description of the selected entity, each on its own line
    detailsSummary: css({ display: 'flex', flexDirection: 'column', gap: theme.spacing(1), '& > p': { margin: 0 } }),
    entityId: css({ fontFamily: theme.typography.fontFamilyMonospace, fontSize: 12, wordBreak: 'break-all', color: theme.colors.text.secondary }),
  };
}
