import { GrafanaTheme2 } from '@grafana/data';
import { css } from '@emotion/css';

export const getAppHeaderStyles = (theme: GrafanaTheme2) => ({
  navContainer: css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: ${theme.spacing(1, 2)};
    background-color: ${theme.colors.background.primary};
    border-bottom: 1px solid ${theme.colors.border.weak};
    position: sticky;
    top: 0;
    z-index: 1000;
  `,
  brandString: css`
    display: flex;
    align-items: center;
    gap: ${theme.spacing(1)};
    font-size: ${theme.typography.h3.fontSize};
    font-weight: ${theme.typography.fontWeightMedium};
    color: ${theme.colors.text.primary};
    text-decoration: none;
    cursor: pointer;
    
    &:hover {
      color: ${theme.colors.text.maxContrast};
    }
  `,
  navLinksDesktop: css`
    display: none;
    
    @media (min-width: 768px) {
      display: flex;
      align-items: center;
      gap: ${theme.spacing(3)};
    }
  `,
  navLinksMobile: css`
    display: flex;
    flex-direction: column;
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    background-color: ${theme.colors.background.secondary};
    border-bottom: 1px solid ${theme.colors.border.weak};
    padding: ${theme.spacing(2)};
    gap: ${theme.spacing(2)};
    
    @media (min-width: 768px) {
      display: none;
    }
  `,
  // Transparent border so the underline of the active link does not shift the others
  link: css`
    padding: ${theme.spacing(0.5, 0)};
    border-bottom: 2px solid transparent;
    color: ${theme.colors.text.secondary};
    text-decoration: none;
    font-weight: ${theme.typography.fontWeightRegular};
    transition: color 0.2s ease;
    cursor: pointer;

    &:hover {
      color: ${theme.colors.text.primary};
    }
  `,
  // Resets the button look so the section reads like the other links
  groupToggle: css`
    display: inline-flex;
    align-items: center;
    gap: ${theme.spacing(0.5)};
    background: none;
    border-top: none;
    border-left: none;
    border-right: none;
    font-size: inherit;
  `,
  groupLabelWhenActive: css`
    color: ${theme.colors.text.secondary};
    font-weight: ${theme.typography.fontWeightRegular};
  `,
  groupSeparator: css`
    color: ${theme.colors.text.disabled};
    font-weight: ${theme.typography.fontWeightRegular};
  `,
  mobileGroup: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(1.5)};
  `,
  mobileGroupLabel: css`
    color: ${theme.colors.text.secondary};
  `,
  mobileGroupChild: css`
    padding-left: ${theme.spacing(2)};
  `,
  mobileGroupSubsection: css`
    padding-left: ${theme.spacing(4)};
  `,
  subsectionMenuItem: css`
    padding-left: ${theme.spacing(3)};
  `,
  activeLink: css`
    color: ${theme.colors.primary.text};
    border-bottom-color: ${theme.colors.primary.main};
    font-weight: ${theme.typography.fontWeightMedium};
  `,
  actionsContainer: css`
    display: flex;
    align-items: center;
    gap: ${theme.spacing(2)};
  `,
  mobileMenuToggle: css`
    @media (min-width: 768px) {
      display: none;
    }
  `,
  logoContainer: css`
     display: flex;
     align-items: center;
     justify-content: center;
     padding: 8px;
  `,
  logoImage: css`
    height: 30px;
    width: auto; 
    display: block; 
  `,
});
