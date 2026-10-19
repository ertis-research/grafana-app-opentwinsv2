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
        controls: css` position: absolute; bottom: 12px; left: 12px; background: ${panelBg}CC; padding: 4px 8px; border-radius: 4px; pointer-events: none; z-index: 10; border: 1px solid ${border}; `,
        nodeCount: css` font-size: 11px; color: ${textSecondary}; font-family: monospace; `,
    }
}
