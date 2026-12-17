import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Dropdown, Icon, IconButton, Menu, useStyles2 } from '@grafana/ui';
import { locationService } from '@grafana/runtime';
import logoSrc from '../../img/logo.svg';
import pluginJson from 'plugin.json';
import { NAV_GROUPS, ROUTES } from 'app-constants';
import { getAppHeaderStyles } from './AppHeader.styles';
import { getOpenTwinsPermissions } from 'utils/utils.permissions';

/** Entry of the header navigation. A section with `children` groups them and has no page of its own. */
interface NavItem {
  path: string;
  label: string;
  children?: NavItem[];
  /** Listed under the previous item as part of it (e.g. models under inference pipelines). */
  isSubsection?: boolean;
}

interface AppHeaderProps {
  basePath: string;
}

export const AppHeader = ({ basePath }: AppHeaderProps) => {
  const styles = useStyles2(getAppHeaderStyles);
  const { canEdit, canConfigure } = getOpenTwinsPermissions();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // useLocation hooks into the router to re-render when the URL changes
  const location = useLocation();
  const currentPath = location.pathname;

  // Define the navigation map based on SceneApp urls
  const navItems: NavItem[] = [
    { path: `${basePath}/${ROUTES.Overview}`, label: 'Overview' },
    { path: `${basePath}/${ROUTES.Twins}`, label: 'Twins' },
    { path: `${basePath}/${ROUTES.Things}`, label: 'Things' },
    ...NAV_GROUPS.map((group) => ({
      path: `${basePath}/${group.route}`,
      label: group.label,
      children: group.sections
        .filter(({ editorOnly }) => canEdit || !editorOnly)
        .map(({ route, label, parentRoute }) => ({ path: `${basePath}/${route}`, label, isSubsection: Boolean(parentRoute) })),
    })),
  ];

  // Helper to handle SPA routing via Grafana's location service
  const navigateTo = (path: string) => {
    locationService.push(path);
    setIsMobileMenuOpen(false); // Close mobile menu after navigation
  };

  const handleNavigation = (e: React.MouseEvent<HTMLElement>, path: string) => {
    e.preventDefault(); // Prevent full page reload
    navigateTo(path);
  };

  // Matches whole segments, so `/things` is not active on `/thingsX`
  const isPathActive = (path: string) => currentPath === path || currentPath.startsWith(`${path}/`);

  const renderLink = (item: NavItem, extraClassName = '') => (
    <a
      key={item.path}
      href={item.path}
      onClick={(e) => handleNavigation(e, item.path)}
      className={`${styles.link} ${extraClassName} ${isPathActive(item.path) ? styles.activeLink : ''}`}
    >
      {item.label}
    </a>
  );

  /**
   * A section with sub-sections opens a menu on desktop; it has no page of its own. While one of its pages
   * is open, the toggle also names that page (e.g. "Resources / Connections"), since the menu is closed.
   */
  const renderDesktopGroup = (item: NavItem, children: NavItem[]) => {
    const activeChild = children.find((child) => isPathActive(child.path));
    return (
      <Dropdown
        key={item.path}
        placement="bottom-start"
        overlay={
          <Menu>
            {children.map((child) => (
              <Menu.Item
                key={child.path}
                label={child.label}
                url={child.path}
                // A sub-section hangs from the section above it
                icon={child.isSubsection ? 'corner-down-right-alt' : undefined}
                className={child.isSubsection ? styles.subsectionMenuItem : undefined}
                active={isPathActive(child.path)}
                onClick={(e) => handleNavigation(e, child.path)}
              />
            ))}
          </Menu>
        }
      >
        <button
          type="button"
          aria-label={activeChild ? `${item.label}: ${activeChild.label}` : item.label}
          className={`${styles.link} ${styles.groupToggle} ${activeChild ? styles.activeLink : ''}`}
        >
          {activeChild ? (
            <>
              <span className={styles.groupLabelWhenActive}>{item.label}</span>
              <span className={styles.groupSeparator}>/</span>
              {activeChild.label}
            </>
          ) : (
            item.label
          )}
          <Icon name="angle-down" />
        </button>
      </Dropdown>
    );
  };

  /** On mobile the menu is already a list, so sub-sections are shown indented under their section. */
  const renderMobileGroup = (item: NavItem, children: NavItem[]) => (
    <div key={item.path} className={styles.mobileGroup}>
      <span className={`${styles.mobileGroupLabel} ${isPathActive(item.path) ? styles.activeLink : ''}`}>
        {item.label}
      </span>
      {children.map((child) => renderLink(child, child.isSubsection ? styles.mobileGroupSubsection : styles.mobileGroupChild))}
    </div>
  );

  const renderNavLinks = (isMobile: boolean) => (
    <div className={isMobile ? styles.navLinksMobile : styles.navLinksDesktop}>
      {navItems.map((item) => {
        if (!item.children) {
          return renderLink(item);
        }
        return isMobile ? renderMobileGroup(item, item.children) : renderDesktopGroup(item, item.children);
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
        {canConfigure && (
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
                cursor: 'pointer',
              }}
            />
          </a>
        )}

        <div className={styles.mobileMenuToggle}>
          <IconButton
            name={isMobileMenuOpen ? 'times' : 'bars'}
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
