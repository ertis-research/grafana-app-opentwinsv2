import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Icon, IconButton, useStyles2 } from '@grafana/ui';
import { GrafanaTheme2 } from '@grafana/data';
import { css } from '@emotion/css';
import { locationService } from '@grafana/runtime';
import pluginJson from '../../plugin.json';
import logoSrc from '../../img/logo.svg'

// IMPORTANT: Replace 'opentwins-app' with your actual plugin ID
const PLUGIN_BASE_URL = `/a/${pluginJson.id}`;

const getStyles = (theme: GrafanaTheme2) => ({
  navContainer: css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: ${theme.spacing(1, 2)};
    background-color: ${theme.colors.background.secondary};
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
  link: css`
    color: ${theme.colors.text.secondary};
    text-decoration: none;
    font-weight: ${theme.typography.fontWeightRegular};
    transition: color 0.2s ease;
    cursor: pointer;

    &:hover {
      color: ${theme.colors.text.primary};
    }
  `,
  activeLink: css`
    color: ${theme.colors.primary.text};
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
     background: ${theme.colors.background.primary};
     padding: 8px;
     border-radius: ${theme.shape.borderRadius()};
     box-shadow: ${theme.shadows.z1};
  `,
  logoImage: css`
    height: 24px; 
    width: auto; 
    display: block; 
  `,
});

export const Navbar = () => {
  const styles = useStyles2(getStyles);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  // useLocation hooks into the router to re-render when the URL changes
  const location = useLocation();
  const currentPath = location.pathname;

  // Define the navigation map based on SceneApp urls
  const navItems = [
    { path: `${PLUGIN_BASE_URL}/overview`, label: 'Overview' },
    { path: `${PLUGIN_BASE_URL}/twins`, label: 'Twins' },
    { path: `${PLUGIN_BASE_URL}/things`, label: 'Things' },
    { path: `${PLUGIN_BASE_URL}/ontologies`, label: 'Ontologies' },
    { path: `${PLUGIN_BASE_URL}/sparql`, label: 'SPARQL' },
    { path: `${PLUGIN_BASE_URL}/connections`, label: 'Connections' },
  ];

  // Helper to handle SPA routing via Grafana's location service
  const handleNavigation = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault(); // Prevent full page reload
    locationService.push(path);
    setIsMobileMenuOpen(false); // Close mobile menu after navigation
  };

  const renderNavLinks = (isMobile: boolean) => (
    <div className={isMobile ? styles.navLinksMobile : styles.navLinksDesktop}>
      {navItems.map((item) => {
        const isActive = currentPath.startsWith(item.path);
        return (
          <a
            key={item.path}
            href={item.path}
            onClick={(e) => handleNavigation(e, item.path)}
            className={`${styles.link} ${isActive ? styles.activeLink : ''}`}
          >
            {item.label}
          </a>
        );
      })}
    </div>
  );

  const isConfigActive = currentPath.startsWith(`${PLUGIN_BASE_URL}/config`);

  return (
    <nav className={styles.navContainer}>
      {/* Brand / Logo */}
      <a 
        href={`${PLUGIN_BASE_URL}/overview`} 
        onClick={(e) => handleNavigation(e, `${PLUGIN_BASE_URL}/overview`)} 
        className={styles.brandString}
      >
        <div className={styles.logoContainer}>
          <img src={logoSrc} alt="OpenTwins Logo" className={styles.logoImage} />
        </div>
        OpenTwinsV2
      </a>

      {/* Main Navigation */}
      {renderNavLinks(false)}

      {/* Actions (Config Icon & Mobile Toggle) */}
      <div className={styles.actionsContainer}>
        <a 
          href={`/plugins/${pluginJson.id}?page=configuration`} 
          onClick={(e) => handleNavigation(e, `/plugins/${pluginJson.id}?page=configuration`)}
          title="Plugin Configuration"
        >
          <Icon 
            name="cog" 
            size="lg" 
            style={{ 
              color: isConfigActive ? 'var(--text-link)' : 'var(--text-color-weak)', 
              cursor: 'pointer' 
            }} 
          />
        </a>

        <div className={styles.mobileMenuToggle}>
          <IconButton 
            name={isMobileMenuOpen ? "times" : "bars"} 
            size="xl" 
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} 
            tooltip="Toggle menu"
          />
        </div>
      </div>

      {/* Mobile Dropdown */}
      {isMobileMenuOpen && renderNavLinks(true)}
    </nav>
  );
};
