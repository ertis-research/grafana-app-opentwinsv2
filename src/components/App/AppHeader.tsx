import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Icon, IconButton, useStyles2 } from '@grafana/ui';
import { locationService } from '@grafana/runtime';
import logoSrc from '../../img/logo.svg'
import pluginJson from 'plugin.json';
import { getAppHeaderStyles } from './AppHeader.styles';

interface AppHeaderProps {
  basePath: string;
}

export const AppHeader = ({basePath}: AppHeaderProps) => {
  const styles = useStyles2(getAppHeaderStyles);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  // useLocation hooks into the router to re-render when the URL changes
  const location = useLocation();
  const currentPath = location.pathname;

  // Define the navigation map based on SceneApp urls
  const navItems = [
    { path: `${basePath}/overview`, label: 'Overview' },
    { path: `${basePath}/twins`, label: 'Twins' },
    { path: `${basePath}/things`, label: 'Things' },
    { path: `${basePath}/ontologies`, label: 'Ontologies' },
    { path: `${basePath}/sparql`, label: 'SPARQL' },
    { path: `${basePath}/connections`, label: 'Connections' },
    { path: `${basePath}/machine-learning`, label: 'Machine Learning' },
    { path: `${basePath}/machine-learning-new`, label: 'Machine Learning NEW' },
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

  const isConfigActive = currentPath.startsWith(`${basePath}/config`);

  return (
    <nav className={styles.navContainer}>
      {/* Brand / Logo */}
      <a 
        href={`${basePath}/overview`} 
        onClick={(e) => handleNavigation(e, `${basePath}/overview`)} 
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
