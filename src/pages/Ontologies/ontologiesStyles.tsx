import React from 'react';
import { GrafanaTheme2 } from '@grafana/data';
import { css } from '@emotion/css';
import { Handle, Position } from 'reactflow';
import { useStyles2 } from '@grafana/ui';

// ---------------------------------------------------------------------------
// Node Component Definition
// ---------------------------------------------------------------------------
export const OntologyNode = ({ data, selected }: { data: any; selected: boolean }) => {
  const styles = useStyles2(getNodeStyles);
  return (
    <div className={`${styles.nodeWrapper} ${selected ? styles.nodeSelected : ''} ${data.dimmed ? styles.nodeDimmed : ''}`}
      style={{ borderColor: selected ? '#fff' : (data.color || '#999'), boxShadow: selected ? `0 0 15px ${data.color}88` : undefined }}
    >
      <Handle type="target" position={Position.Top} className={styles.handle} />
      <div className={styles.nodeLabel}>{data.label}</div>
      {data.types && data.types.length > 0 && (
        <div className={styles.nodeTypes} style={{ color: data.color }}>
          &laquo; {data.types.join(', ')} &raquo;
        </div>
      )}
      {!data.expanded && data.hasChildren && (
        <div className={styles.expandButton} style={{ background: data.color }}>+</div>
      )}
      <Handle type="source" position={Position.Bottom} className={styles.handle} />
    </div>
  );
};

export const nodeTypes = { ontologyNode: OntologyNode };

// ---------------------------------------------------------------------------
// Theme Layout & Styles
// ---------------------------------------------------------------------------
export function getStyles(theme: GrafanaTheme2) {
  const surface = theme.colors.background.secondary;
  const panelBg = theme.colors.background.primary;
  const textPrimary = theme.colors.text.primary;
  const textSecondary = theme.colors.text.secondary;
  const border = theme.colors.border.weak;
  const hoverBg = theme.colors.action.hover;
  const primaryMain = theme.colors.primary.main;
  
  return {
    // === TWO COLUMN LAYOUT ===
    wrapper: css`
      display: grid;
      grid-template-columns: 300px 1fr; /* 2 Columns */
      gap: 16px;
      width: 100%;
      height: 100%;
      min-height: 700px;
      
      @media (max-width: 768px) {
        grid-template-columns: 1fr;
        display: flex; /* Opcional: cambiar a flex para apilar mejor */
        flex-direction: column;
      }
    `,

    // === LEFT COLUMN (SIDEBAR) ===
    sidebar: css`
      display: flex;
      flex-direction: column;
      gap: 16px;
      height: 100%;
    `,
    uploadCard: css`
      background: ${surface};
      border: 1px solid ${border};
      border-radius: ${theme.shape.borderRadius(2)};
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    `,
    listCard: css`
      background: ${surface};
      border: 1px solid ${border};
      border-radius: ${theme.shape.borderRadius(2)};
      padding: 16px;
      display: flex;
      flex-direction: column;
      flex-grow: 1;
      overflow: hidden; /* Contains the scroll area */
    `,
    cardTitle: css`
      margin: 0;
      font-size: 14px;
      color: ${textPrimary};
      font-weight: 600;
      border-bottom: 1px solid ${border};
      padding-bottom: 8px;
    `,
    uploadFormGroup: css`
      display: flex;
      flex-direction: column;
      gap: 8px;
    `,
    scrollArea: css`
      flex-grow: 1;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding-right: 4px;
      
      &::-webkit-scrollbar { width: 6px; }
      &::-webkit-scrollbar-track { background: transparent; }
      &::-webkit-scrollbar-thumb { background: ${border}; border-radius: 4px; }
    `,
    listItem: css`
      padding: 8px 12px;
      background: ${panelBg};
      border: 1px solid ${border};
      border-radius: ${theme.shape.borderRadius(1)};
      cursor: pointer;
      font-size: 13px;
      color: ${textPrimary};
      transition: background 0.2s, border-color 0.2s;
      word-break: break-all;

      &:hover { background: ${hoverBg}; }
    `,
    listItemSelected: css`
      border-color: ${primaryMain};
      background: ${theme.colors.primary.transparent};
      font-weight: bold;
    `,
    loadingText: css`
      font-size: 12px;
      color: ${textSecondary};
      text-align: center;
      padding: 8px;
    `,

    // === RIGHT COLUMN (GRAPH AREA) ===
    graphColumn: css`
      display: flex;
      flex-direction: column;
      gap: 12px;
      height: 100%;
    `,
    graphHeader: css`
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: ${surface};
      padding: 12px 16px;
      border: 1px solid ${border};
      border-radius: ${theme.shape.borderRadius(2)};
    `,
    graphTitle: css`
      font-size: 14px;
      font-weight: bold;
      color: ${textPrimary};
    `,
    graphActions: css`
      display: flex;
      gap: 8px;
    `,
    canvasContainer: css`
      position: relative;
      flex-grow: 1;
      background: ${surface};
      border: 1px solid ${border};
      border-radius: ${theme.shape.borderRadius(2)};
      overflow: hidden;
    `,

    // === COMMON UI ELEMENTS ===
    inputField: css`
      background: ${panelBg};
      border: 1px solid ${border};
      color: ${textPrimary};
      padding: 8px 12px;
      border-radius: ${theme.shape.borderRadius(1)};
      font-size: 13px;
      outline: none;
      width: 100%;
      box-sizing: border-box;
      &:focus { border-color: ${primaryMain}; }
    `,
    primaryBtn: css`
      background: ${primaryMain};
      color: ${theme.colors.primary.contrastText};
      padding: 8px 16px;
      border-radius: ${theme.shape.borderRadius(1)};
      cursor: pointer;
      font-size: 13px;
      font-weight: 500;
      border: none;
      transition: background 0.2s;
      &:hover:not([data-disabled="true"]) { 
      background: ${theme.colors.primary.shade}; 
      }
      &[data-disabled="true"] { 
        opacity: 0.5; 
        cursor: not-allowed; 
        background: ${theme.colors.primary.shade}; 
      }
    `,
    secondaryBtn: css`
      background: ${panelBg};
      color: ${textPrimary};
      padding: 6px 12px;
      border-radius: ${theme.shape.borderRadius(1)};
      border: 1px solid ${border};
      cursor: pointer;
      font-size: 13px;
      &:hover:not(:disabled) { background: ${hoverBg}; border-color: ${primaryMain}; }
      &:disabled { opacity: 0.5; cursor: not-allowed; }
    `,
    secondaryBtnActive: css`
      background: ${theme.colors.primary.transparent};
      border-color: ${primaryMain};
      color: ${primaryMain};
    `,
    dangerBtn: css`
      background: ${theme.colors.error.main};
      color: white;
      padding: 6px 12px;
      border-radius: ${theme.shape.borderRadius(1)};
      border: none;
      cursor: pointer;
      font-size: 13px;
      &:hover:not(:disabled) { background: ${theme.colors.error.shade}; }
      &:disabled { opacity: 0.5; cursor: not-allowed; }
    `,

    // === DETAILS PANEL & OTHER STYLES (Kept standard from original) ===
    detailsPanel: css`
      position: absolute;
      top: 0; right: 0; bottom: 0;
      width: 320px;
      background: ${panelBg};
      border-left: 1px solid ${border};
      box-shadow: ${theme.shadows.z2};
      z-index: 15;
      display: flex;
      flex-direction: column;
      animation: slideIn 0.3s ease;
      @keyframes slideIn { from { transform: translateX(100%); } to { transform: translateX(0); } }

      @media (max-width: 768px) {
        width: 100%;
        border-left: none;
      }
    `,
    detailsHeader: css`
      display: flex; justify-content: space-between; align-items: center;
      padding: 16px; border-bottom: 1px solid ${border}; background: ${surface};
    `,
    detailsTitle: css` margin: 0; font-size: 16px; color: ${textPrimary}; word-break: break-word; `,
    closeButton: css`
      background: none; border: none; color: ${textSecondary}; cursor: pointer;
      font-size: 16px; padding: 4px; border-radius: ${theme.shape.borderRadius(1)};
      &:hover { color: ${textPrimary}; background: ${hoverBg}; }
    `,
    detailsContent: css` padding: 16px; overflow-y: auto; flex-grow: 1; display: flex; flex-direction: column; gap: 16px; `,
    sectionTitle: css`
      font-size: 11px; text-transform: uppercase; font-weight: 700;
      letter-spacing: 0.06em; color: ${textSecondary}; border-bottom: 1px solid ${border};
      padding-bottom: 4px; margin-bottom: 8px;
    `,
    typeTags: css` display: flex; flex-wrap: wrap; gap: 6px; `,
    tag: css`
      padding: 2px 8px; border: 1px solid ${border}; border-radius: 12px;
      font-size: 11px; background: ${surface}; color: ${textPrimary};
    `,
    interactiveTag: css`
      cursor: pointer; transition: background 0.2s;
      &:hover { background: ${hoverBg}; border-color: ${primaryMain} !important; }
    `,
    propertiesList: css` display: flex; flex-direction: column; gap: 8px; `,
    propertyItem: css` display: flex; flex-direction: column; gap: 2px; `,
    propertyKey: css` font-size: 11px; color: ${theme.colors.primary.text}; `,
    propertyValue: css` font-size: 13px; color: ${textPrimary}; word-break: break-word; font-family: monospace; `,
    relationsList: css` display: flex; flex-direction: column; gap: 8px; `,
    relationItem: css`
      display: flex; flex-direction: column; gap: 2px; background: ${surface}; padding: 8px;
      border-radius: 6px; cursor: pointer; transition: background 0.2s, border-color 0.2s;
      border: 1px solid transparent;
      &:hover { background: ${hoverBg}; border-color: ${primaryMain}; }
    `,
    relationLabel: css` font-size: 10px; color: ${textSecondary}; text-transform: uppercase; `,
    relationTarget: css` font-size: 13px; color: ${theme.colors.primary.text}; font-weight: 500; word-break: break-all; `,
    emptyText: css` font-size: 12px; color: ${textSecondary}; font-style: italic; `,
    
    // JSON-LD Drawer
    jsonLdPanel: css`
      position: absolute; top: 0; left: 0; bottom: 0; width: 420px; max-width: 60%;
      background: ${panelBg}; border-right: 1px solid ${border}; box-shadow: ${theme.shadows.z2};
      z-index: 15; display: flex; flex-direction: column;

      @media (max-width: 768px) {
        width: 100%;
        max-width: 100%;
        border-right: none;
      }
    `,
    jsonLdPanelHeader: css`
      display: flex; align-items: center; justify-content: space-between;
      padding: 12px 16px; border-bottom: 1px solid ${border}; background: ${surface};
    `,
    jsonLdPre: css`
      flex-grow: 1; margin: 0; padding: 16px; overflow: auto;
      font-family: monospace; font-size: 12px; line-height: 1.65; color: ${textPrimary};
    `,
    controls: css` position: absolute; bottom: 12px; left: 12px; background: ${panelBg}CC; padding: 4px 8px; border-radius: 4px; pointer-events: none; z-index: 10; border: 1px solid ${border}; `,
    nodeCount: css` font-size: 11px; color: ${textSecondary}; font-family: monospace; `,
    overlay: css` position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 12px; background: rgba(0,0,0,0.5); z-index: 10; color: white; `,
    spinner: css` width: 22px; height: 22px; border: 2px solid ${border}; border-top-color: ${primaryMain}; border-radius: 50%; animation: spin 0.75s linear infinite; @keyframes spin { to { transform: rotate(360deg); } } `,
    error: css` position: absolute; top: 12px; left: 50%; transform: translateX(-50%); background: ${theme.colors.error.transparent}; border: 1px solid ${theme.colors.error.border}; color: ${theme.colors.error.text}; padding: 8px 16px; border-radius: ${theme.shape.borderRadius(1)}; z-index: 20; `,
    emptyState: css` position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: ${textSecondary}; font-size: 14px; `,
  };
}

// ---------------------------------------------------------------------------
// Node specific styles
// ---------------------------------------------------------------------------
function getNodeStyles(theme: GrafanaTheme2) {
  return {
    nodeWrapper: css`
      background: ${theme.colors.background.primary}; border: 2px solid ${theme.colors.border.strong};
      border-radius: ${theme.shape.borderRadius(2)}; padding: 8px 12px; color: ${theme.colors.text.primary};
      font-family: monospace; min-width: 150px; max-width: 220px; position: relative;
      box-shadow: ${theme.shadows.z2}; transition: all 0.3s ease; opacity: 1;
    `,
    nodeSelected: css` background: ${theme.colors.primary.transparent}; border-color: ${theme.colors.primary.main}; `,
    nodeDimmed: css` opacity: 0.4; `,
    handle: css` background: ${theme.colors.border.strong} !important; width: 8px !important; height: 8px !important; `,
    nodeLabel: css` text-align: center; font-weight: bold; font-size: 13px; word-break: break-word; `,
    nodeTypes: css` text-align: center; font-size: 10px; margin: 2px 0 0 0; color: ${theme.colors.text.secondary}; font-weight: 600; `,
    expandButton: css`
      position: absolute; right: -8px; bottom: -8px; background: ${theme.colors.background.secondary};
      color: ${theme.colors.text.primary}; border: 1px solid ${theme.colors.border.weak}; border-radius: 50%;
      width: 18px; height: 18px; display: flex; align-items: center; justify-content: center;
      font-weight: bold; font-size: 12px; cursor: pointer; box-shadow: ${theme.shadows.z1};
      &:hover { background: ${theme.colors.action.hover}; color: ${theme.colors.primary.main}; border-color: ${theme.colors.primary.main}; }
    `,
  };
}
