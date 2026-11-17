import { css, keyframes } from "@emotion/css";
import { GrafanaTheme2 } from "@grafana/data";

export const getConnectionDetailsStyles = (theme: GrafanaTheme2) => {

    return {
      card: css`
        background-color: ${theme.colors.background.primary};
        border: 1px solid ${theme.colors.border.weak};
        border-radius: ${theme.shape.radius.default};
        display: flex;
        flex-direction: column;
        min-height: 0;
        height: auto;
        min-width: 0;

        @media (max-width: 1200px){
          height: auto;
          min-height: auto;
        }
      `,
      detailsList: css`
        display: flex;
        flex-direction: column;
        gap: ${theme.spacing(1.5)};
        overflow-y: auto;
        padding-top: ${theme.spacing(1)};
        min-width: 0;
        
        &:last-child {
          border-bottom: none;
          padding-bottom: 0;
        }
      `,
      detailItem: css`
        display: grid;
        grid-template-columns: 150px 1fr;
        align-items: baseline;
        gap: ${theme.spacing(2)};
        padding-bottom: ${theme.spacing(1)};
        border-bottom: 1px solid ${theme.colors.border.weak};  

        ${theme.breakpoints.down('sm')} {
          grid-template-columns: 1fr;
          gap: ${theme.spacing(0.5)};
        }
      `,
      borderLess: css`
        border-bottom: none;
        padding-bottom: 0px;
      `,
      scrollLess: css`
        overflow-y: visible !important; 
      `,
      detailLabel: css`
        font-size: ${theme.typography.size.sm};
        color: ${theme.colors.text.secondary};
        font-weight: ${theme.typography.fontWeightMedium};
        padding-left: ${theme.spacing(2)};
      `,
      detailValue: css`
        font-size: ${theme.typography.size.sm};
        color: ${theme.colors.text.secondary};
        font-weight: ${theme.typography.fontWeightMedium};
        padding-left: ${theme.spacing(2)};
      `,
      containersSection: css`
        padding: ${theme.spacing(2)};
        background-color: ${theme.colors.background.secondary};
        border-top: 1px solid ${theme.colors.border.weak};
      `,
      sectionTitle: css`
        font-size: ${theme.typography.size.md};
        font-weight: ${theme.typography.fontWeightMedium};
        margin-bottom: ${theme.spacing(1)};
        padding-left: ${theme.spacing(1)};
      `,
      containerList: css`
        display: flex;
        flex-direction: column;
        gap: ${theme.spacing(1)};
      `,
      containerRow: css`
        display: grid;
        grid-template-columns: 60px 1fr auto;
        grid-template-areas: "name image status";
        background-color: ${theme.colors.background.primary};
        border: 1px solid ${theme.colors.border.weak};
        border-radius: ${theme.shape.radius.default};
        padding: ${theme.spacing(1)};
        align-items: center;

        ${theme.breakpoints.down('md')} {
          grid-template-columns: auto auto auto;
          grid-template-areas: 
            "name status"
            "image image";
          padding-left: ${theme.spacing(1.5)};
          padding-right: ${theme.spacing(1.5)};
          padding-top: ${theme.spacing(1)};
        }

        ${theme.breakpoints.down('sm')} {
          grid-template-columns: auto;
          grid-template-areas: 
            "name"
            "image"
            "status";
        }
      `,
      containerName: css`
        grid-area: name;
        font-weight: ${theme.typography.fontWeightMedium};
        word-break: break-word;
      `,
      monoValue: css`
        font-family: ${theme.typography.fontFamilyMonospace};
        color: ${theme.colors.text.primary};
        font-size: ${theme.typography.size.sm};
        word-break: break-all;
      `,
      header: css`
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: ${theme.spacing(1.5)} ${theme.spacing(2)};
        background-color: ${theme.colors.background.secondary};
        border-bottom: 1px solid ${theme.colors.border.weak};
        gap: ${theme.spacing(2)};

        /* On very small screens, stack the title and status */
        ${theme.breakpoints.down('sm')} {
          flex-direction: column;
          align-items: flex-start;
        }
      `,
      title: css`
        font-size: ${theme.typography.size.lg};
        font-weight: ${theme.typography.fontWeightMedium};
        color: ${theme.colors.text.primary};
        margin: 0;
        word-break: break-all;
      `,
      dataList: css`
        display: flex;
        flex-direction: column;
        flex: 1 1 0;
        min-width: 0;
        overflow: auto;

        @media (max-width: 1200px){
          flex: 1 1 0%;
        }
      `,
      dataSection: css`
        background-color: ${theme.colors.background.secondary};
        border-top: 1px solid ${theme.colors.border.weak};
        padding: ${theme.spacing(2)};
        display: flex;
        flex-direction: column;
        flex: 1 1 0;
        min-width: 0;
      `,
      dataBlock: css`
        margin-bottom: ${theme.spacing(2)};
        &:last-child {
          margin-bottom: 0;
        }

        display: flex;
        flex-direction: column;
        flex: 1 1 0%;
        min-width: 0;
      `,
      dataKeyHeader: css`
        font-family: ${theme.typography.fontFamilyMonospace};
        font-size: ${theme.typography.size.sm};
        font-weight: ${theme.typography.fontWeightBold};
        color: ${theme.colors.text.secondary};
        margin-bottom: ${theme.spacing(0.5)};
        display: flex;
        align-items: center;
        gap: ${theme.spacing(1)};
        
        &::before {
          content: '📄';
          font-size: ${theme.typography.size.md};
        }
      `,
      dataPayload: css`
        font-family: ${theme.typography.fontFamilyMonospace};
        font-size: ${theme.typography.size.sm};
        background-color: ${theme.colors.background.canvas};
        border: 1px solid ${theme.colors.border.medium};
        border-radius: ${theme.shape.radius.default};
        padding: ${theme.spacing(1.5)};
        color: ${theme.colors.text.primary};
        white-space: pre; /* Preserves all whitespace and line breaks */
        overflow-x: auto; /* Adds a horizontal scrollbar if lines are too long */
        margin: 0;
        flex: 1 1 0;
        min-height: 100px;
        
        height: calc(min(100%, 300px));

        @media (max-width: 1200px){
          flex: 1 1 0%;
          max-height: 300px;
        }
      `,
      scrollingRowsContainer: css`
        flex: 1 1 0;
        overflow: auto;
        min-height: 150px;
        font-family: ${theme.typography.fontFamilyMonospace};
        background-color: ${theme.colors.background.primary};
        font-size: ${theme.typography.size.sm};
      `,
      innerScroll: css`
        flex: 1 1 0%;
        overflow: auto;
        display: flex;
        flex-direction: row;
        min-width: 0;
        gap: 16px;
        height: 100%;

        & > div{
          flex: 1 1 0%;
          min-width: 0;
          min-height: 0;
          height:100%;
          display: flex;
          flex-direction: column;
          overflow: auto;
          gap: 16px;

          & > div:last-child{
            flex: 1 1 0%;
          }

          @media (max-width:1200px){
            flex: 1 1 0%;
            height: auto;
            min-height: auto;
            overflow: initial;
          }
        }

        @media (max-width:1200px){
          flex-direction: column;
          flex: 1 1 0%;
          height: auto;
          min-height: auto;
        }
      `,
      logRow: css`
        display: grid;
        /* Only 4 columns now! The content area takes the rest of the space */
        grid-template-columns: auto 75px 50px 1fr;
        grid-template-areas: "index time level content";
        gap: ${theme.spacing(2)};
        padding: ${theme.spacing(1)};
        border-bottom: 1px solid ${theme.colors.border.weak};
        
        &:hover {
            background-color: ${theme.colors.action.hover};
        }

        /* On mobile, stack everything neatly */
        ${theme.breakpoints.down('sm')} {
            grid-template-columns: 35px 1fr;
            grid-template-areas: 
            "index time"
            ". level"
            ". content";
        }
        `,
      lastLogRow: css`
          border-bottom: 0px !important;
      `,
      index: css`
        grid-area: index;
        color: ${theme.colors.text.disabled};
        text-align: right;
        user-select: none;
        display: flex;
        align-items: center;
        padding-left: ${theme.spacing(1.5)};
      `,
      timestamp: css`
        grid-area: time;
        color: ${theme.colors.text.secondary};
        // white-space: nowrap;
        display: flex;
        align-items: center;
        justify-content: left;
      `,
      level: css`
        grid-area: level;
        font-weight: ${theme.typography.fontWeightBold};
        text-transform: uppercase;
        display: flex;
        align-items: center;
        justify-content: center;
      `,
      contentArea: css`
        grid-area: content;
        display: flex;
        flex-direction: column;
        gap: ${theme.spacing(0.5)};
        min-width: 0; /* Enforces text truncation for long paths */
      `,
      message: css`
        color: ${theme.colors.text.primary};
        word-break: break-word;
      `,
      metaWrapper: css`
        display: flex;
        gap: ${theme.spacing(1)};
        align-items: center;
        /* Makes the meta row slightly smaller so it doesn't distract from the message */
        font-size: ${theme.typography.size.xs}; 
      `,
      badge: css`
        color: ${theme.colors.text.secondary};
        border: 1px solid ${theme.colors.border.medium};
        padding: 0 ${theme.spacing(1)};
        border-radius: ${theme.shape.radius.pill};
        white-space: nowrap;
      `,
      path: css`
        color: ${theme.colors.text.disabled};
        font-style: italic;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      `,
      k8sHeader: css`
        display: flex;
        flex-direction: row;
        justify-content: space-between;
        flex: none !important;
      `,
      reloadButton: css`
        height: 32px;
        border: 1px solid ${theme.colors.border.medium};
        border-radius: 4px;
      `,
      spinner: css`
        display: inline-block;
        animation: ${spin} 1s linear infinite;
      `,
      loading: css`
        color: ${theme.colors.text.disabled};
        cursor: not-allowed;
      `
    };
}

const spin = keyframes`
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
`;

export const getLevelColor = (level: string, theme: GrafanaTheme2) => {
    switch (level.toLowerCase()) {
        case 'error':
        case 'err':
        case 'fatal':
            return css`color: ${theme.colors.error.text};`;
        case 'warn':
        case 'warning':
            return css`color: ${theme.colors.warning.text};`;
        case 'info':
            return css`color: ${theme.colors.info.text};`;
        case 'debug':
        case 'trace':
            return css`color: ${theme.colors.text.disabled};`;
        default:
            return css`color: ${theme.colors.text.primary};`;
    }
};

export const getStatusStyle = (status: string, theme: GrafanaTheme2) => {
  const normalized = status.toLowerCase();
  
  let bgColor = theme.colors.background.secondary;
  let textColor = theme.colors.text.primary;
  let borderColor = theme.colors.border.medium;

  if (['running', 'succeeded', 'ready', 'active'].includes(normalized)) {
    bgColor = theme.colors.success.transparent;
    textColor = theme.colors.success.text;
    borderColor = theme.colors.success.border;
  } else if (['pending', 'creating', 'paused'].includes(normalized)) {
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
    font-size: ${theme.typography.size.sm};
    font-weight: ${theme.typography.fontWeightMedium};
    text-transform: capitalize;
    text-align: center;
  `;
};
