import { GrafanaTheme2 } from '@grafana/data';
import { css } from '@emotion/css';

export const getStyles = (theme: GrafanaTheme2) => ({
  wrapper: css`
    padding: ${theme.spacing(3)};
    background: ${theme.colors.background.secondary};
    border-radius: ${theme.shape.radius.default};
    height: 100%;
  `,
  topHeader: css`
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: ${theme.spacing(3)};
    
    @media (max-width: 800px) {
      flex-direction: column;
      align-items: flex-start;
      gap: 12px;
    }
  `,
  statusBadge: css`
    padding: 8px 16px;
    border-radius: 20px;
    background: ${theme.colors.background.primary};
    border: 1px solid ${theme.colors.border.strong};
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: bold;
  `,
  mainGrid: css`
    display: grid;
    grid-template-columns: 1.2fr 1fr 1.2fr;
    gap: 24px;
    height: calc(100vh - 220px);
    min-height: 600px;

    @media (max-width: 1200px) {
      grid-template-columns: 1fr 1fr;
      height: auto;
      min-height: unset;
    }

    @media (max-width: 800px) {
      grid-template-columns: 1fr;
    }
  `,
  sectionContainer: css`
    background: ${theme.colors.background.primary};
    border: 1px solid ${theme.colors.border.weak};
    border-radius: ${theme.shape.radius.default};
    padding: ${theme.spacing(2)};
    display: flex;
    flex-direction: column;
    overflow: hidden;
    
    @media (max-width: 1200px) {
      min-height: 500px;
    }
  `,
  sectionHeader: css`
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 20px;
    font-weight: 600;
    color: ${theme.colors.primary.text};
    margin-bottom: ${theme.spacing(2)};
    padding-bottom: ${theme.spacing(2)};
    border-bottom: 3px solid ${theme.colors.primary.border};
  `,
  scrollContainer: css`
    flex: 1;
    overflow-y: auto;
    padding-right: 12px;
    
    @media (max-width: 1200px) {
      max-height: 800px;
    }
  `,
  dynamicSection: css`
    margin-top: 30px;
    padding-top: 24px;
    border-top: 1px solid ${theme.colors.border.weak};
  `,
  itemBox: css`
    border: 2px dashed ${theme.colors.border.medium};
    padding: 20px;
    margin-bottom: 20px;
    border-radius: 12px;
    background: rgba(128, 128, 128, 0.03);
  `,
  cardWrapper: css`
    cursor: pointer;
    margin-bottom: 12px;
    transition: transform 0.1s;
    &:hover { transform: scale(1.02); }
  `,
  prettyBox: css`
    padding: ${theme.spacing(3)};
    background: ${theme.colors.background.secondary};
    border-radius: ${theme.shape.radius.default};
    border-left: 6px solid ${theme.colors.primary.main};
    margin-bottom: 24px;
    box-shadow: ${theme.shadows.z1};
  `,
  detailRow: css`
    margin-bottom: 14px;
    font-size: 16px;
  `,
  detailBox: css`
    background: rgba(128, 128, 128, 0.1);
    padding: 24px;
    margin-bottom: 20px;
    border-radius: 12px;
    border: 1px solid ${theme.colors.border.medium};
  `,
  executionRow: css`
    padding: 18px;
    border-bottom: 1px solid ${theme.colors.border.weak};
    font-size: 16px;
    &:last-child { border-bottom: none; }
  `,
  emptyState: css`
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: ${theme.colors.text.disabled};
    text-align: center;
    gap: 10px;
  `,
});
