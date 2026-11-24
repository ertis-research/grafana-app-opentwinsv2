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
        wrapper: css`
            display: grid;
            grid-template-columns: 300px 1fr;
            gap: 16px;
            width: 100%;
            height: 100%;
            min-height: 700px;
            flex: 1 1 0;
            
            ${theme.breakpoints.down('md')} {
                grid-template-columns: 1fr;
                grid-template-rows: 300px 1fr;
                // display: flex;
                // flex-direction: column;
                
            }
        `,
        sidebar: css`
            display: flex;
            flex-direction: column;
            gap: 16px;
            height: 100%;
        `,
        listCard: css`
            background: ${surface};
            border: 1px solid ${border};
            border-radius: ${theme.shape.radius.default};
            padding: 12px;
            display: flex;
            flex-direction: column;
            flex-grow: 1;
            overflow: hidden;
        `,
        cardTitle: css`
            margin: 0;
            font-size: 14px;
            color: ${textPrimary};
            font-weight: 600;
            border-bottom: 1px solid ${border};
            padding-bottom: 8px;
            /* Same title-to-search spacing as the Overview lists, which get it from a flex gap */
            margin-bottom: ${theme.spacing(1)};
            display: flex;
            align-items: center;
            gap: 6px;
        `,
        scrollArea: css`
            flex: 1 1 0px;
            overflow-y: auto;
            display: flex;
            flex-direction: column;
            gap: 4px;
            padding-right: 4px;
            // max-height: calc((40px + 4px) * 10); // Show max 12 items without scrolling
        `,
        listItem: css`
            padding: 8px 12px;
            height: 40px;
            background: ${panelBg};
            border: 1px solid ${border};
            border-radius: ${theme.shape.radius.default};
            cursor: pointer;
            font-size: 13px;
            color: ${textPrimary};
            transition: background 0.2s, border-color 0.2s;
            min-height: fit-content !important;
            white-space: no-wrap;
            text-overflow: ellipsis;
            overflow-x: hidden;
            height: auto;
    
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
            display: flex;
            justify-content: center;
            align-items: center;
            gap: 8px;
        `,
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
            border-radius: ${theme.shape.radius.default};
            flex-shrink: 0;

            ${theme.breakpoints.down('lg')}{
                flex-direction: column;
                gap: 10px;
            }
        `,
        fullgraphHeader: css`
            flex-grow: 1;
        `,
        limited: css`
            max-height: 70%;
            height: min-content;
            // height: calc(min(auto, 70%));
        `,
        graphTitle: css`
            font-size: 14px;
            font-weight: bold;
            color: ${textPrimary};
            ${theme.breakpoints.down('lg')}{
                width: 100%;
                overflow-x: hidden;
                text-overflow: ellipsis;
            }
        `,
        graphActions: css`
            display: flex;
            align-items: center;
            gap: 8px;

            ${theme.breakpoints.down('lg')}{
                width: 100%;

                > button {
                    flex-grow: 1; 
                    flex-shrink: 1;
                    justify-content: center;
                }
            }

            ${theme.breakpoints.down('sm')}{
                flex-direction: column;
                gap: 10px;

                > button {
                    width: 100%; 
                }
            }
        `,
        canvasContainer: css`
            position: relative;
            flex-grow: 1;
            background: ${surface};
            border: 1px solid ${border};
            border-radius: ${theme.shape.radius.default};
            overflow: hidden;
        `,
        overlay: css` position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,0.5); z-index: 10; color: white; `,
        error: css` position: absolute; top: 12px; left: 50%; transform: translateX(-50%); background: ${theme.colors.error.transparent}; border: 1px solid ${theme.colors.error.border}; color: ${theme.colors.error.text}; padding: 8px 16px; border-radius: ${theme.shape.radius.default}; z-index: 20; `,
        // JSON-LD Drawer
        jsonLdPanel: css`
            position: absolute; top: 0; left: 0; bottom: 0; width: 420px; max-width: 60%;
            background: ${panelBg}; border-right: 1px solid ${border}; box-shadow: ${theme.shadows.z2};
            z-index: 15; display: flex; flex-direction: column;

            @media (max-width: 768px) {
                width: 100%; max-width: 100%; border-right: none;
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
        // The text is shorter than a button (line-height ~21px vs 32px), so without a min-height the view
        // header ends up shorter than the sidebar header, which always holds buttons (md Button = spacing(4)).
        unselectedHint: css`
            display: flex;
            align-items: center;
            min-height: ${theme.spacing(4)};
            margin: 0;
            overflow-wrap: anywhere;
            color: ${textSecondary};
        `,
        
    };
}
