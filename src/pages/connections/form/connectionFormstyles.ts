import { css } from "@emotion/css";
import { GrafanaTheme2 } from "@grafana/data";

export function getConnectionFormStyles(theme: GrafanaTheme2){
    const textSecondary = theme.colors.text.secondary;
    const border = theme.colors.border.medium;
    const bgSecondary = theme.colors.background.secondary;
    return {
        categoryHeader: css`
            border-bottom: 1px solid ${border};
            padding-bottom: 8px;
            margin-bottom: 15px;
        `,
        subMenuContainer: css`
            display: flex;
            margin-top: 15px;
            width: 100%;
            gap: 10px;

            & div{
                flex: 1 1 100%;
            }

            ${theme.breakpoints.down('sm')}{
                flex-direction: column;
            }
        `,
        multiForm: css`
            display: flex;
            flex-direction: row;
            width: 100%;

            ${theme.breakpoints.down(400)}{
                flex-direction: column;
            }
        `,
        leftSubInput: css`        
        * {
            border-top-right-radius: 0 !important;
            border-bottom-right-radius: 0 !important;
        }

        &:focus-within {
            position: relative;
            z-index: 2;
        }

        ${theme.breakpoints.down(400)} {
            width: 100%;

            * {
                border-top-right-radius: 2px !important;
                border-bottom-right-radius: 0 !important;
                border-top-left-radius: 2px !important;
                border-bottom-left-radius: 0 !important;
            }
        }
        `,

        smallerSubInput: css`
            width: 85px;
            flex: 0 1 auto;

            ${theme.breakpoints.down(400)} {
                width: 100%;
            }
        `,
        biggerSubInput: css`
            flex: 1 1 auto;
        `,
        rightSubInput: css`
        margin-left: -1px; /* Horizontal overlap */
        
        * {
            border-top-left-radius: 0 !important;
            border-bottom-left-radius: 0 !important;
        }

        &:focus-within {
            position: relative;
            z-index: 2;
        }

        ${theme.breakpoints.down(400)} {
            margin-left: 0;
            margin-top: -1px;
            width: 100%; /* Ensure it matches the select width */

            * {
                border-top-right-radius: 0 !important;
                border-bottom-right-radius: 2px !important;
                border-top-left-radius: 0 !important;
                border-bottom-left-radius: 2px !important;
            }
        }
        `
    }
}