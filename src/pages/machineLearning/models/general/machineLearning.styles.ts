import { css } from "@emotion/css";
import { GrafanaTheme2 } from "@grafana/data";

export function getMLStyles(theme: GrafanaTheme2){

    const secBg = theme.colors.background.secondary;
    const border = theme.colors.border.weak;
    const radius = theme.shape.radius.default;
    const primBg = theme.colors.background.primary;

    return {
        main: css`
            display: flex;
            flex-direction: column;
            width: 100%;
            min-height: 0;
            min-width: 0;
            height: 100%;
            flex: 1 1 0;
        `,

        // ---------------------- SELECTOR ----------------------
        selectorWrapper: css`
            flex-shrink: 1;
            display:flex;
            overflow-x: auto;
        `,
        selectorKey: css`
            font-size: ${theme.typography.h6.fontSize};

            padding:10px;
            cursor: pointer;
            border-radius: ${radius} ${radius} 0px 0px;
            background: ${primBg};
            border: 1px solid ${primBg};
            transition: background 0.2s linear;
            &:hover{
                background: ${border};
                border-color: ${border};
            }
        `,
        selectorActiveKey: css`
            background: ${secBg};
            border: 1px solid ${border};
            &:hover{
                background: ${secBg};
            }
        `,

        // ---------------------- VIEW ----------------------

        mainViewWrapper: css`
            flex: 1 0 0;
            overflow-y: auto;
            background: ${secBg};
            border-radius: 0px ${radius} ${radius} ${radius};
            border: 1px solid ${border};
            padding: 10px;
        `
    }
}