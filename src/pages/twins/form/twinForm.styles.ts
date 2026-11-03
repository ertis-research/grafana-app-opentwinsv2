import { css } from '@emotion/css';
import { colorManipulator, GrafanaTheme2 } from '@grafana/data';

const SIDEBAR_WIDTH = 360;

export const getStyles = (theme: GrafanaTheme2) => {
  const border = `1px solid ${theme.colors.border.weak}`;

  return {
    // Same sizing as the Twins list page (ListSplitRenderer) so the toolbar sits at the same height
    pageWrapper: css`
      display: flex;
      flex-direction: column;
      gap: 12px;
      width: 100%;
      height: 100%;
      min-height: 700px;
      flex: 1 1 0;
    `,
    // Extends listSplit `graphHeader`: only allows wrapping on narrow screens
    toolbar: css`
      flex-wrap: wrap;
      gap: ${theme.spacing(1)};
    `,
    toolbarGroup: css`
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: ${theme.spacing(1.5)};
      min-width: 0;
    `,
    twinIdInput: css`
      width: 300px;
      max-width: 100%;
    `,
    ontologySelect: css`
      width: 260px;
    `,
    // On narrow screens canvas and sidebar are stacked and the page scrolls, instead of both
    // sharing (and squeezing) the viewport height
    body: css`
      position: relative;
      display: flex;
      flex: 1 1 0;
      min-height: 0;
      gap: 12px;

      @media (max-width: 900px) {
        flex: none;
        flex-direction: column;
      }
    `,
    canvasColumn: css`
      position: relative;
      flex: 1 1 0;
      min-width: 0;
      min-height: 400px;
      background: ${theme.colors.background.secondary};
      border: ${border};
      border-radius: ${theme.shape.radius.default};
      overflow: hidden;
    `,
    canvasOverlay: css`
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: ${theme.spacing(1.5)};
      background: rgba(0, 0, 0, 0.5);
      color: white;
      z-index: 10;
    `,
    savingOverlay: css`
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: ${theme.spacing(1.5)};
      background: ${colorManipulator.alpha(theme.colors.background.canvas, 0.7)};
      color: ${theme.colors.text.primary};
      font-size: ${theme.typography.h5.fontSize};
      border-radius: ${theme.shape.radius.default};
      z-index: 50;
      cursor: progress;
    `,
    canvasHint: css`
      position: absolute;
      bottom: ${theme.spacing(2)};
      left: 50%;
      transform: translateX(-50%);
      max-width: min(620px, 80%);
      padding: ${theme.spacing(1, 2)};
      background: ${theme.colors.background.primary};
      border: ${border};
      border-radius: ${theme.shape.radius.default};
      color: ${theme.colors.text.secondary};
      font-size: ${theme.typography.bodySmall.fontSize};
      text-align: center;
      pointer-events: none;
      z-index: 5;
    `,
    canvasHintLink: css`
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
    modeSelector: css`
      display: inline-flex;
      align-items: center;
    `,
    sidebar: css`
      display: flex;
      flex-direction: column;
      gap: ${theme.spacing(2)};
      width: ${SIDEBAR_WIDTH}px;
      flex-shrink: 0;
      min-height: 0;
      padding: ${theme.spacing(2)};
      background: ${theme.colors.background.secondary};
      border: ${border};
      border-radius: ${theme.shape.radius.default};
      overflow: hidden;

      /* A definite height (not max-height) lets the inspector and the lists scroll inside it */
      @media (max-width: 900px) {
        width: 100%;
        height: 70vh;
        min-height: 420px;
      }
    `,

    // Palette
    paletteSection: css`
      display: flex;
      flex-direction: column;
      gap: ${theme.spacing(1)};
    `,
    paletteButtons: css`
      display: flex;
      gap: ${theme.spacing(1)};
    `,
    paletteListSection: css`
      display: flex;
      flex-direction: column;
      gap: ${theme.spacing(1)};
      flex: 1 1 0;
      min-height: 0;
    `,
    paletteHint: css`
      color: ${theme.colors.text.secondary};
      font-size: ${theme.typography.bodySmall.fontSize};
      display: flex;
      align-items: center;
      gap: ${theme.spacing(1)};
    `,
    sectionTitle: css`
      margin: 0;
      font-size: 14px;
      font-weight: 600;
      color: ${theme.colors.text.primary};
    `,
    sectionHeaderRow: css`
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: ${theme.spacing(1)};
    `,
    scrollList: css`
      display: flex;
      flex-direction: column;
      gap: 4px;
      flex: 1 1 0;
      min-height: 0;
      overflow-y: auto;
      padding-right: 4px;
    `,
    // flex-shrink: 0 keeps every entry at its content height inside the scrolling column;
    // otherwise the entries shrink to their padding and their title/id get clipped
    listItem: css`
      display: flex;
      align-items: center;
      gap: ${theme.spacing(1)};
      flex-shrink: 0;
      padding: ${theme.spacing(0.75, 1, 0.75, 1.5)};
      background: ${theme.colors.background.primary};
      border: ${border};
      border-radius: ${theme.shape.radius.default};
      transition: background 0.2s;

      &:hover {
        background: ${theme.colors.action.hover};
      }
    `,
    listItemText: css`
      display: flex;
      flex-direction: column;
      flex: 1 1 0;
      min-width: 0;
    `,
    listItemTitle: css`
      font-size: 13px;
      font-weight: ${theme.typography.fontWeightMedium};
      color: ${theme.colors.text.primary};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    `,
    listItemSubtitle: css`
      font-size: 11px;
      color: ${theme.colors.text.secondary};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    `,
    instanceCount: css`
      font-weight: normal;
      color: ${theme.colors.text.secondary};
    `,
    colorDot: css`
      width: 10px;
      height: 10px;
      border-radius: 50%;
      flex-shrink: 0;
    `,
    onCanvasIcon: css`
      color: ${theme.colors.success.text};
      margin: 0 ${theme.spacing(0.5)};
    `,
    listStatus: css`
      display: flex;
      align-items: center;
      justify-content: center;
      gap: ${theme.spacing(1)};
      padding: ${theme.spacing(1)};
      font-size: 12px;
      color: ${theme.colors.text.secondary};
      text-align: center;
    `,
    loadMore: css`
      align-self: center;
      flex-shrink: 0;
      margin: ${theme.spacing(1, 0)};
    `,
    mutedNote: css`
      display: flex;
      gap: ${theme.spacing(1)};
      font-size: 12px;
      color: ${theme.colors.text.secondary};
    `,

    // Inspector
    inspector: css`
      display: flex;
      flex-direction: column;
      flex: 1 1 0;
      min-height: 0;
      margin: -${theme.spacing(2)};
    `,
    panelHeader: css`
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: ${theme.spacing(1)};
      padding: ${theme.spacing(1.5, 2)};
      border-bottom: ${border};
    `,
    panelHeaderTitle: css`
      display: flex;
      align-items: center;
      gap: ${theme.spacing(1)};
      min-width: 0;
      font-weight: 600;

      span:last-child {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    `,
    inspectorBody: css`
      display: flex;
      flex-direction: column;
      gap: ${theme.spacing(1.5)};
      flex: 1 1 0;
      min-height: 0;
      overflow-y: auto;
      padding: ${theme.spacing(2)};

      /* Children keep their height and the body scrolls; shrinking them made the fields overlap */
      > * {
        flex-shrink: 0;
      }
    `,
    inspectorFooter: css`
      display: flex;
      flex-wrap: wrap;
      gap: ${theme.spacing(1)};
      padding: ${theme.spacing(1.5, 2)};
      border-top: ${border};
    `,
    inspectorSectionTitle: css`
      margin: ${theme.spacing(1, 0, 0)};
      font-size: 13px;
      font-weight: 600;
    `,
    inspectorActions: css`
      display: flex;
      gap: ${theme.spacing(1)};
      margin-top: ${theme.spacing(1)};
    `,
    compactField: css`
      margin-bottom: 0;
    `,
    infoGrid: css`
      display: grid;
      grid-template-columns: max-content 1fr;
      gap: ${theme.spacing(0.5, 1.5)};
      font-size: 12px;

      > span:nth-child(odd) {
        color: ${theme.colors.text.secondary};
      }
      code,
      span {
        word-break: break-all;
      }
    `,
    mutedText: css`
      font-size: 12px;
      color: ${theme.colors.text.secondary};
    `,
    readOnlyList: css`
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;

      li {
        display: flex;
        align-items: center;
        gap: ${theme.spacing(1)};
        padding: ${theme.spacing(0.5, 1)};
        background: ${theme.colors.background.primary};
        border-radius: ${theme.shape.radius.default};
        font-size: 12px;
      }
    `,
    entryName: css`
      font-weight: 500;
      white-space: nowrap;
    `,
    entryDetail: css`
      flex: 1 1 0;
      min-width: 0;
      color: ${theme.colors.text.secondary};
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      text-align: right;
    `,
    section: css`
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
      border-top: ${border};
      padding-top: ${theme.spacing(1)};
    `,
    sectionHeader: css`
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: ${theme.spacing(1)};
    `,
    sectionToggle: css`
      display: flex;
      align-items: center;
      gap: ${theme.spacing(0.5)};
      flex: 1 1 auto;
      min-width: 0;
      padding: ${theme.spacing(0.5, 0)};
      background: none;
      border: none;
      color: ${theme.colors.text.primary};
      font-size: 13px;
      font-weight: 600;
      text-align: left;
      cursor: pointer;
    `,
    sectionCount: css`
      padding: 0 ${theme.spacing(0.75)};
      border-radius: ${theme.shape.radius.pill};
      background: ${theme.colors.background.canvas};
      color: ${theme.colors.text.secondary};
      font-size: 11px;
      font-weight: normal;
    `,
    sectionBody: css`
      display: flex;
      flex-direction: column;
      gap: ${theme.spacing(0.75)};
      padding-top: ${theme.spacing(0.5)};
    `,
    itemCard: css`
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
      background: ${theme.colors.background.primary};
      border: ${border};
      border-radius: ${theme.shape.radius.default};
    `,
    itemSummary: css`
      display: flex;
      align-items: center;
      gap: ${theme.spacing(0.5)};
      padding-right: ${theme.spacing(0.5)};
    `,
    itemToggle: css`
      display: flex;
      align-items: center;
      gap: ${theme.spacing(1)};
      flex: 1 1 auto;
      min-width: 0;
      padding: ${theme.spacing(0.75, 1)};
      background: none;
      border: none;
      color: ${theme.colors.text.primary};
      font-size: 12px;
      text-align: left;
      cursor: pointer;
    `,
    itemEditor: css`
      display: flex;
      flex-direction: column;
      gap: ${theme.spacing(1)};
      padding: ${theme.spacing(1)};
      border-top: ${border};
    `,

    // Modals
    modalForm: css`
      display: flex;
      flex-direction: column;
      gap: ${theme.spacing(1)};
    `,
    codeTextArea: css`
      font-family: ${theme.typography.fontFamilyMonospace};
      font-size: 12px;
    `,
    relationEnds: css`
      display: flex;
      align-items: center;
      gap: ${theme.spacing(1)};
      padding: ${theme.spacing(1, 1.5)};
      background: ${theme.colors.background.secondary};
      border-radius: ${theme.shape.radius.default};
      word-break: break-all;
    `,
  };
};
