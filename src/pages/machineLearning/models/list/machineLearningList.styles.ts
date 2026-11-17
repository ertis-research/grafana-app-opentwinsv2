import { css } from "@emotion/css";
import { GrafanaTheme2 } from "@grafana/data";
import { getStyles } from "pages/listsplitview/listSplit.styles";

export function getMLListStyles(theme: GrafanaTheme2){
    const primBg = theme.colors.background.primary;
    const border = theme.colors.border.weak;
    return{
        ...getStyles(theme),
        mlViewWrapper: css`
            height: 100%;
            width: 100%;
            padding: 20px;
            display: flex;
            flex-direction: row;
            gap: 10px;

            ${theme.breakpoints.down('lg')}{
                flex-direction: column;
                height: auto;
                flex-grow: 1;
                flex-shrink: 0;
            }
        `,
        card: css`
            background: ${primBg};
            border: 1px solid ${border};
            border-radius: ${theme.shape.radius.default};
        `,
        infoWrapper: css`
            height: 100%;
            display: flex;
            flex-direction:  column;
            flex: 1 1 0%;

            ${theme.breakpoints.down('lg')}{
                flex: 1 0 100%;
                height: auto;
            }
        `,
        funcWrapper: css`
            flex: 1 1 0;
            height: 100%;
            display: flex;
            flex-direction: column;
            gap: 10px;

            ${theme.breakpoints.down('lg')}{
                flex: 1 0 100%;
                height: auto;
            }
        `,
        deployWrapper: css`
            flex-grow: 0;
            display: flex;
            flex-direction: column;
        `,
        inferenceWrapper: css`
            flex: 1 1 0;
            display: flex;
            flex-direction: column;
        `,
        // card: css`
        //     background-color: ${theme.colors.background.primary};
        //     border: 1px solid ${theme.colors.border.weak};
        //     border-radius: ${theme.shape.radius.default};
        //     display: flex;
        //     flex-direction: column;
        //     min-height: 0;
        //     height: auto;
        //     min-width: 0;
        //     margin-bottom: ${theme.spacing(2)};
        // `,
        header: css`
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: ${theme.spacing(1.5)} ${theme.spacing(2)};
            background-color: ${theme.colors.background.secondary};
            border-bottom: 1px solid ${theme.colors.border.weak};
            gap: ${theme.spacing(2)};
            flex-shrink: 0;
        `,
        title: css`
            font-size: ${theme.typography.h4.fontSize};
            font-weight: ${theme.typography.fontWeightMedium};
            color: ${theme.colors.text.primary};
            margin: 0;
            word-break: break-all;
        `,
        detailsList: css`
            display: flex;
            flex-direction: column;
            gap: ${theme.spacing(1.5)};
            padding: ${theme.spacing(2)} 0px;
            overflow-y: auto;

            ${theme.breakpoints.down('md')}{
                flex-shrink:0;
                flex-grow: 1;
            }
        `,
        detailItem: css`
            display: grid;
            grid-template-columns: 40% 1fr;
            align-items: baseline;
            gap: ${theme.spacing(2)};
            padding-bottom: ${theme.spacing(1)};
            padding-left:  ${theme.spacing(2)};
            border-bottom: 1px solid ${theme.colors.border.weak};
            flex-shrink: 0;
            ${theme.breakpoints.down('sm')}{
                grid-template-columns: 1fr !important;
                gap: 5px;
            }

            ${theme.breakpoints.down('lg')}{
                grid-template-columns: 40% 1fr;
                flex-shrink:0;
            }
        `,
        borderLess: css`
            border-bottom: none;
            padding-bottom: 0px;
        `,
        detailLabel: css`
            font-size: ${theme.typography.bodySmall.fontSize};
            color: ${theme.colors.text.secondary};
            font-weight: ${theme.typography.fontWeightMedium};
        `,
        detailValue: css`
            font-size: ${theme.typography.bodySmall.fontSize};
            color: ${theme.colors.text.secondary};
            font-weight: ${theme.typography.fontWeightMedium};
            padding-left: ${theme.spacing(2)};
            overflow-x: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            pading-right: ${theme.spacing(2)};
        `,
        dataSection: css`
            background-color: ${theme.colors.background.secondary};
            border-top: 1px solid ${theme.colors.border.weak};
            padding: ${theme.spacing(2)};
            display: flex;
            flex-direction: column;

            ${theme.breakpoints.down('md')}{
                flex-shrink:0;
            }
        `,
        sectionTitle: css`
            font-size: ${theme.typography.body.fontSize};
            font-weight: ${theme.typography.fontWeightMedium};
            margin-bottom: ${theme.spacing(1)};
            flex-shrink: 0;
        `,
        dataPayload: css`
            font-family: ${theme.typography.fontFamilyMonospace};
            font-size: ${theme.typography.bodySmall.fontSize};
            background-color: ${theme.colors.background.canvas};
            border: 1px solid ${theme.colors.border.medium};
            border-radius: ${theme.shape.radius.default};
            padding: ${theme.spacing(1.5)};
            color: ${theme.colors.text.primary};
            white-space: pre;
            overflow-x: auto;
            overflow-y: auto;
            margin: 0;
            flex-grow: 1;
        `,
        badgeGroup: css`
            display: flex;
            flex-wrap: wrap;
            gap: ${theme.spacing(1)};
            overflow-y: auto;
        `,
        tagBadge: css`
            background-color: ${theme.colors.background.primary};
            border: 1px solid ${theme.colors.border.medium};
            color: ${theme.colors.text.secondary};
            padding: 2px ${theme.spacing(1)};
            border-radius: ${theme.shape.radius.pill};
            font-size: ${theme.typography.pxToRem(10)};
        `,
        deployField: css`

            margin-bottom: 0;
            padding: ${theme.spacing(2)};
            border-bottom: 1px solid ${border};
            flex-shrink: 0;
        `,
        deployForm: css`
            display: flex;
            flex-direction: row;
            justify-content: space-around;
            align-items: end;
            gap: 10px;

            ${theme.breakpoints.down('xl')}{
                flex-direction: column;
                align-items: start;
                width: 100%;
            }

            ${theme.breakpoints.down('md')}{
                flex-direction: row;
                align-items: end;
                width: 100%;
            }
        `,
        deployInput: css`
            min-width: 200px !important;
            flex-grow: 1;
        `,
        deployButton: css`
            flex-shrink: 0;
            min-width: 0;

            ${theme.breakpoints.down('xl')}{
                width: 100%;
            }

            ${theme.breakpoints.down('md')}{
                width: auto;
            }
        `,
        deleteDeployment: css`
            display: flex;
            justify-content: center;
            margin: 0px 15px;
        `,
        modelsWrapper: css`
            display: flex;
            flex-direction: row;
            gap: 10px;
            overflow-x: auto;
            flex-grow: 1;
            
            padding: 10px;
            background-color: ${theme.colors.background.secondary};
            flex-shrink: 0;
            // flex: 1 1 0;
        `,
        currentDeploysTitle: css`
            background-color: ${theme.colors.background.secondary};
            padding: 0px 15px;
            padding-top: 5px;
            margin-bottom: 0;
        `,
        model: css`
            height: 100%;
            border: 1px solid ${border};
            flex: 1 0 0;
            cursor: pointer;
            background-color: ${primBg};
            transition: background-color linear 0.2s;
            border-radius: ${theme.shape.radius.default};
            display: flex;
            flex-direction: column;
            min-width: 150px !important;
            max-width: 150px;
            &:hover{
                background-color: ${theme.colors.action.hover};;
            }

            >span {
                padding: 5px 10px;
            }
        `, 
        selectedModel: css`
            border: 1px solid ${theme.colors.primary.border};
            background: ${theme.colors.primary.transparent};
        `,
        modelTitle: css`
            border-bottom: 1px solid ${border};
            font-weight: ${theme.typography.fontWeightBold};
            color: ${theme.colors.primary.text};
            display: flex;
            justify-content: space-between;
            width: 100%;
        `,
        operationsWrapper: css`
            display: flex;
            flex-direction: column;
            justify-content: center;
            background: ${theme.colors.background.secondary};
            border-bottom: 1px solid ${theme.colors.border.weak}; /* using standard Grafana border */
            width: 100%;
            flex-grow: 1;
        `,
        /* The Grid Container handling the animation */
        operationsGrid: css`
            display: grid;
            transition: grid-template-rows 0.3s ease-in-out;
            width: 100%;
        `,
        operationsGridCollapsed: css`
            grid-template-rows: 0fr;
        `,
        operationsGridUncollapsed: css`
            grid-template-rows: 1fr;
        `,
        collapseWrapper: css`
            min-height: 0;
            overflow-y: scroll; 
        `,
        /* The Content Wrapper */
        operationsList: css`
            display: flex;
            flex-direction: column;
            gap: 10px;
            padding: 5px;
            overflow-y: auto;
            width: 100%;
            max-height: 50vh;
        `,
        operation: css`
            background-color: ${theme.colors.background.secondary};
            border: 1px solid ${border};
            border-radius: ${theme.shape.radius.default};
        `,
        operationsHeader: css`
            display: flex;
            flex-direction: row;
            justify-content: space-between;
            border-bottom: 1px solid ${border};
            background-color: ${primBg};
            padding: 5px 10px;
        `,
        operationSubPart: css`
            display: flex;
            gap: 10px;
            align-items: center;
        `,
        operationName: css`
            color: ${theme.colors.text.disabled};
            font-weight: ${theme.typography.fontWeightLight};
            overflow: hidden;
            flex-grow: 0;
            white-space: nowrap;
            text-overflow: ellipsis;
        `,
        emptyMessage: css`
            color: ${theme.colors.text.secondary};
            width: 100%;
            text-align: center;
        `,
        customModalHeader: css`
            display: flex;
            width: 100%;
            align-items: center;
            justify-content: space-between;
            gap: ${theme.spacing(2)};
            margin-right: 10px;
            padding: 10px;
        `,
        stackedModal: css`
            max-width: 80%; 
            width: 800px;
            transform: translate(15px, 15px);
            z-index: 1060 !important; 
        `,
        modelDisabled: css`
            cursor: disabled;
        `,
        inputLabel: css`
            flex-shrink: 1;
            background: ${theme.colors.background.secondary};
            border: 1px solid ${border};
            padding: 5px;
        `,
        inputRow: css`
            display: flex;
            width: 100%;

            > div{
                height: auto; 
            }
        `,
        getStatusStyle: (status: string) => {
            const normalized = (status || '').toLowerCase();
            let bgColor = theme.colors.background.secondary;
            let textColor = theme.colors.text.primary;
            let borderColor = theme.colors.border.medium;

            if (['running', 'succeeded', 'ready', 'completed', 'finished'].includes(normalized)) {
                bgColor = theme.colors.success.transparent;
                textColor = theme.colors.success.text;
                borderColor = theme.colors.success.border;
            } else if (['pending', 'queued', 'creating'].includes(normalized)) {
                bgColor = theme.colors.warning.transparent;
                textColor = theme.colors.warning.text;
                borderColor = theme.colors.warning.border;
            } else if (['failed', 'crashloopbackoff', 'error'].includes(normalized)) {
                bgColor = theme.colors.error.transparent;
                textColor = theme.colors.error.text;
                borderColor = theme.colors.error.border;
            }

            return css`
                background-color: ${bgColor};
                color: ${textColor};
                border: 1px solid ${borderColor};
                padding: 2px ${theme.spacing(1)};
                border-radius: ${theme.shape.radius.default};
                font-size: ${theme.typography.bodySmall.fontSize};
                font-weight: ${theme.typography.fontWeightMedium};
                text-transform: capitalize;
                text-align: center;
            `;
            }
    }
}
