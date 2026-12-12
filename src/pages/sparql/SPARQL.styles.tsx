import { css } from "@emotion/css";
import { GrafanaTheme2 } from "@grafana/data";
import { getStyles } from "pages/listsplitview/listSplit.styles";

export function getSPARQLStyles(theme: GrafanaTheme2){
    const primaryBg = theme.colors.background.primary;
    const secondaryBg = theme.colors.background.secondary;
    const border = theme.colors.border.medium;
    const textSec = theme.colors.text.secondary;
    const textPrimary = theme.colors.text.primary;
    const h3Size = theme.typography.h3.fontSize;

    return {
        ...getStyles(theme),
        headerWrapper: css`
            display: flex;
            flex-direction: row;
            justify-content: space-between;
            align-items: center;
            width: 100%;
            padding-bottom: 10px;
        `,
        selector: css`
            display: flex;
            flex-direction: row;
            background-color: ${primaryBg};
            border: 1px solid ${border};
            border-radius: 2px;

            > span {
                border-right: 1px solid ${border}; 
                padding: 2px 10px;
                cursor: pointer;
                color: ${textSec};
            }

            > span:last-child{
                border-right: 0px solid ${border}; 
            }
        `,
        selected: css`
            color: ${textPrimary} !important;
            background-color: ${secondaryBg};
        `,
        queryWrapper: css`
            padding: 20px;
            width: 100%;
            display: flex;
            flex-direction: column;
            height: 100%;
            min-height: 0; 
            box-sizing: border-box;
        `,
        queryForm: css`
            flex: 1 1 0px;
            min-height: 0;
            width: 100%;
            overflow: hidden;
        `,
        queryLimited: css`
            // max-height: 70%;
        `,
        queryBuilderWrapper: css`
            width: 100%;
            padding: 10px 0px;
            height: 100%
            overflow-y: auto;

            > :last-child{
                padding-bottom: 0;   
                margin-bottom: 0;
            }
        `,
        ruleRow: css`
            width: 100%;
            display: grid;
            grid-template-columns: 20px 20% 10% 15% auto 20px;
            gap: 10px;
            padding-bottom: 10px;
            border: 0px;
        `,
        groupRow: css`
            width: 100%;
            display: flex;
            align-items: center;
            position: relative;
            display: flex;
            flex-direction: column;
            border-left: 2px solid ${border};
            border-radius: 2px;
            padding-left: 5px;
            margin-bottom: 10px;

             > :last-child{
                padding-bottom: 0;   
                margin-bottom: 0;
            }
        `,
        headerRow: css`
            margin-bottom: 10px;
            display: flex;
            align-items: center;
        `,
        bodyGroup: css`
            width: 100%;
            margin-bottom: 5px;

             > :last-child{
                padding-bottom: 0;   
                margin-bottom: 0;
            }
        `,
        combinator: css`
            padding-bottom: 10px;
            width: 100%;
        `,
        queryField: css`
            margin-bottom: 10px;
        `,
        mainField: css`
            min-height: 0;
            width: 100%;
        `,
        selectFieldSet: css`
            & > label {
                font-size: ${h3Size};
                font-weight: inherit;
                padding-left: 0;
            }

            & > div {
                flex-grow: 1;
                min-width: 0;
            }
        `,
        builder: css`
            height: 100%;
            display: grid;
            grid-template-rows: min-content minmax(0, 1fr);
            min-height: 0;
        `,
        innerContent: css`
            /* Added to allow the grid 0fr transition to hide the button perfectly */
            overflow: hidden;
            min-height: 0;
            width: 100%;
            display: flex;
            justify-content: center;
            padding-top: 10px;
        `,
        collapsedReplacement: css`
            display: grid;
            grid-template-rows: 0fr;
            opacity: 0;
            visibility: hidden;
            pointer-events: none;
            transition: grid-template-rows 0.4s ease-in-out, opacity 0.4s ease-in-out, visibility 0.4s;
            width: 100%;
            justify-content: center;
        `,
        collapsedShow: css`
            pointer-events: auto;
            visibility: visible;
            grid-template-rows: 1fr;
            opacity: 1;
        `,
        expanded: css`
            display: grid;
            grid-template-rows: 1fr;
            grid-template-columns: 100%;
            opacity: 1;
            /* Added flex-grow to the transition */
            transition: grid-template-rows 0.4s ease-in-out, opacity 0.4s ease-in-out, visibility 0.4s, flex-grow 0.4s ease-in-out;
            width: 100%;
            justify-content: start;
            pointer-events: auto;
            /* CRUCIAL FIX: Makes it fill the remaining space */
            flex-grow: 1; 
            min-height: 0; 
        `,
        expandedHide: css`
            grid-template-rows: 0fr;
            opacity: 0;
            visibility: hidden;
            pointer-events: none;
            /* CRUCIAL FIX: Removes the grow when collapsed so it shrinks */
            flex-grow: 0; 
        `,
        queryPreview: css`
            width: 100%;
            position: relative;
            z-index: 10;
            display: flex;
            flex-direction: rows;
            gap: 10px;
            align-items: center;
            margin: 10px;
        `,
        whereClauseWrapper: css`
            display: flex;
            width: 100%;
            overflow-y: auto;

            ${theme.breakpoints.down(400)}{
                flex-direction: column;
            }
        `,
       viewWrapper: css`
            height: 100%;
            width: 100%;
            padding: 20px;
            display: flex;
            flex-direction: column; /* Better for handling overall layout */
        `,
        resultViewWrapper: css`
            height: 100%;
            width: 100%;
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
            grid-auto-rows: max-content;
            /* CHANGED: Stretch cards in each row to equal height */
            align-items: stretch; 
            gap: 16px;
            overflow-y: auto;
            padding-right: 8px; /* space for scrollbar */
        `,
        resultWrapper: css`
            display: flex;
            flex-direction: column;
            background: ${theme.colors.background.primary};
            padding: 16px;
            border-radius: ${theme.shape.radius.default};
            border: 1px solid ${border};
            gap: 4px;
            /* CHANGED: Fills 100% of the stretched grid cell height */
            height: 100%; 
            box-sizing: border-box;
        `,
        resultEntryWrapper: css`
            display: flex;
            flex-direction: column;
            border-bottom: 1px dashed ${theme.colors.border.weak};
            padding: 8px 0px;
            width: 100%;
            min-width: 0;
            
            &:last-child {
                border-bottom: 0;
                padding-bottom: 0;
            }
        `,
        queryKey: css`
            /* Adjusted typography to look more like a standard data label */
            color: ${theme.colors.text.secondary};
            font-size: 12px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            font-weight: 600;
            margin-bottom: 4px;
        `,
        queryMessage: css`
            align-self: center;
            width: 100%;
            text-align: center;
        `,
        emptyMessage: css`
            color: ${textSec};
        `,
        errorMessage: css`
            color: ${theme.colors.error.text};
            text-align: left !important;
            white-space: pre-line;
            border: 1px solid ${theme.colors.error.border};
            border-radius: 6px;
            padding: 20px;
            background-color: ${theme.colors.error.transparent};
            font-weight: 400;
        `,
        queryValue: css`
            display: block;
            width: 100%;
            color: ${theme.colors.text.primary};
            overflow-wrap: break-word;
            word-break: break-word;
            white-space: pre-wrap;
        `,
    }
} 
