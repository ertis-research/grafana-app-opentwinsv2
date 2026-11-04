import { css } from "@emotion/css";
import { GrafanaTheme2 } from "@grafana/data";

export function getStyles(theme: GrafanaTheme2) {
    const surface = theme.colors.background.secondary;
    const panelBg = theme.colors.background.primary;
    const textPrimary = theme.colors.text.primary;
    const textSecondary = theme.colors.text.secondary;
    const border = theme.colors.border.weak;
    const hoverBg = theme.colors.action.hover;
    const primaryMain = theme.colors.primary.main;

    return {
        // === DETAILS PANEL ===
        container: css`
            width: 100%;
            height: 100%;
            position: relative;
            display: flex;
            flex-grow: 1;
        `,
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
        detailsContent: css`
            padding: 16px; overflow-y: auto; flex: 1 1 auto; min-height: 0;
            display: flex; flex-direction: column;
            & > * { flex-shrink: 0; }   /* sin esto las secciones se comprimen y se superponen en pantallas bajas */
        `,
        sectionTitle: css`
            font-size: 11px; text-transform: uppercase; font-weight: 700;
            letter-spacing: 0.06em; color: ${textSecondary}; border-bottom: 1px solid ${border};
            padding-bottom: 4px; margin: 20px 0 8px;
            &:first-child { margin-top: 0; }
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

        // === RELATION GROUPS ===
        groupHeader: css`
            display: flex; align-items: center; gap: 6px; width: 100%;
            padding: 4px 6px; border: none; border-radius: 4px; background: transparent;
            color: ${textPrimary}; font-size: 12px; text-align: left; cursor: pointer;
            &:hover { background: ${hoverBg}; }
        `,
        groupName: css` flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; `,
        groupCount: css`
            font-size: 11px; color: ${textSecondary}; background: ${surface};
            border-radius: 8px; padding: 0 6px; font-family: monospace;
        `,
        groupItems: css` display: flex; flex-direction: column; gap: 6px; padding: 6px 0 4px 18px; `,
        groupItemsFlat: css` padding: 0; `,
        showMore: css`
            align-self: flex-start; border: none; background: transparent; padding: 2px 0;
            font-size: 12px; color: ${theme.colors.text.link}; cursor: pointer;
            &:hover { text-decoration: underline; }
        `,

        // === LEGEND ===
        // stretch: el botón de la leyenda toma siempre la altura exacta del buscador
        topRightPanel: css` display: flex; align-items: stretch; gap: 8px; `,
        legendAnchor: css` position: relative; display: flex; `,
        legendToggle: css`
            position: relative; display: flex; align-items: center; justify-content: center;
            width: 32px; padding: 0; box-sizing: border-box;
            border: 1px solid ${theme.components.input.borderColor}; border-radius: ${theme.shape.radius.default};
            background: ${theme.components.input.background}; color: ${textPrimary}; cursor: pointer;
            &:hover { border-color: ${theme.components.input.borderHover}; }
        `,
        legendToggleActive: css` border-color: ${primaryMain}; color: ${theme.colors.primary.text}; `,
        legendBadge: css`
            position: absolute; top: -6px; right: -6px; min-width: 16px; height: 16px; padding: 0 4px;
            border-radius: 8px; background: ${primaryMain}; color: ${theme.colors.primary.contrastText};
            font-size: 10px; line-height: 16px; text-align: center;
        `,
        legend: css`
            position: absolute; top: calc(100% + 8px); right: 0; z-index: 5;
            width: 280px; background: ${panelBg}; border: 1px solid ${border}; border-radius: 4px;
            box-shadow: ${theme.shadows.z2}; padding: 0 8px 8px; display: flex; flex-direction: column; gap: 6px;
        `,
        legendHeader: css` display: flex; align-items: center; justify-content: space-between; `,
        legendSearch: css` margin-top: 2px; `,
        legendActions: css` display: flex; gap: 12px; `,
        legendList: css` display: flex; flex-direction: column; max-height: 240px; overflow-y: auto; `,
        legendRow: css`
            display: flex; align-items: center; gap: 8px; width: 100%; padding: 3px 4px;
            border: none; border-radius: 4px; background: transparent; color: ${textPrimary};
            font-size: 12px; text-align: left; cursor: pointer;
            &:hover { background: ${hoverBg}; }
        `,
        legendRowHidden: css` opacity: 0.45; `,
        legendSwatch: css` width: 12px; height: 12px; border-radius: 3px; flex-shrink: 0; border: 1px solid ${border}; `,
        controls: css` position: absolute; bottom: 12px; left: 12px; background: ${panelBg}CC; padding: 4px 8px; border-radius: 4px; pointer-events: none; z-index: 10; border: 1px solid ${border}; `,
        nodeCount: css` font-size: 11px; color: ${textSecondary}; font-family: monospace; `,
    }
}
