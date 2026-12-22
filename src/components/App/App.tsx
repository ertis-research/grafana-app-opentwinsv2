import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { SceneApp, useSceneApp } from '@grafana/scenes';
import { AppRootProps, GrafanaTheme2, locationUtil } from '@grafana/data';
import {
  isMachineLearningConfigured,
  PluginPropsContext,
  rememberPluginJsonData,
  usePluginMeta,
} from '../../utils/utils.plugin';
import type { JsonData } from 'types/pluginSettings.types';
import { ontologiesPage } from 'pages/ontologies/ontologiesPage';
import { AppHeader } from './AppHeader';
import { Alert, LinkButton, TextLink, useStyles2 } from '@grafana/ui';
import { css } from '@emotion/css';
import { overviewPage } from 'pages/overview/overviewPage';
import { thingsListPage } from 'pages/things/list/thingsListPage';
import { twinsListPage } from 'pages/twins/list/twinsListPage';
import pluginJson from 'plugin.json';
import {
  BROWSER_SCROLL_ROUTES,
  EXACT_ROUTE_REDIRECTS,
  LEGACY_ROUTE_REDIRECTS,
  NAV_GROUPS,
  PLUGIN_CONFIG_URL,
  ROUTES,
} from 'app-constants';
import { prefixRoute } from 'utils/utils.routing';
import { thingsDetailsPage } from 'pages/things/details/thingsDetailsPage';
import { thingNewFormPage } from 'pages/things/form/thingNewFormPage';
import { twinNewFormPage } from 'pages/twins/form/twinNewFormPage';
import { connectionsPage } from 'pages/connections/list/connectionsListPage';
import { connectionDetailsPage } from 'pages/connections/details/connectionDetailsPage';
import { connectionNewPage } from 'pages/connections/form/connectionNewFormPage';
import { sparqlPage } from 'pages/sparql/SPARQLPage';
import { pipelinesListPage } from 'pages/machineLearning/pipelines/list/pipelinesListPage';
import { pipelineNewFormPage } from 'pages/machineLearning/pipelines/form/pipelineNewFormPage';
import { pipelineEditFormPage } from 'pages/machineLearning/pipelines/form/pipelineEditFormPage';
import { pipelineDetailsPage } from 'pages/machineLearning/pipelines/details/pipelineDetailsPage';
import { modelsPage } from 'pages/machineLearning/models/modelsPage';
import { trainingNewFormPage } from 'pages/machineLearning/models/form/trainingNewFormPage';
import { validationPage } from 'pages/validation/validationPage';
import { trackPluginHistory } from 'utils/utils.navigation';
import { getOpenTwinsPermissions } from 'utils/utils.permissions';

// Back buttons need to know which earlier history entries are pages of the plugin
trackPluginHistory();

// --- Layout Styles ---
const getStyles = (theme: GrafanaTheme2) => ({
  appLayout: css`
    display: flex;
    flex-direction: column;
    height: 100%;
    min-width: 0;
    width: 100%;
    background-color: ${theme.colors.background.primary};
    flex: 1 1 0%;

    & div:not(.page-initial, .page-initial *){
      min-width: 0;
      min-height: 0;
    }
  `,
  sceneContainer: css`
    flex: 1 1 0%;
    min-height: 0;
    min-width: 0;
    display: flex;
    height: 100%;
    overflow: hidden;
    overflow-y: auto;
    position: relative;
  `,
  appContainer: css`
    display: flex;
    min-height: 0;
    height:100%;
    position: relative;
    overflow: hidden;
    min-width: 0;

    /* Grafana Alerts keep their own layout: forcing flex/column on their inner divs squeezed the icon against the title */
    /* With a long body the icon box (a flex item with shrink 1) shrinks below its svg and the icon touches the title */
    & [role='alert'] > [data-testid^='data-testid Alert'] > :first-child,
    & [role='status'] > [data-testid^='data-testid Alert'] > :first-child {
      flex-shrink: 0;
    }

    & div:not(.otv2-intial, .otv2-intial *, [role='alert'], [role='alert'] *, [role='status'], [role='status'] *){
      display: flex !important;
      flex: 1 1 0% !important;
      min-height: 0 !important;
      flex-direction: column;
      min-width: 0 !important;
      
      /* Ensure they don't have their own overflow rules hiding things early */
      // overflow: hidden; 
    }
  `,
  // Pages in BROWSER_SCROLL_ROUTES: no fixed height, so the page grows and the browser scrolls it
  browserScroll: css`
    height: auto;
    flex: 0 0 auto;
    overflow: visible;
  `,
  // Page-wide notices read better as a centred box than stretched across the whole scene area
  centeredNotice: css`
    align-self: flex-start;
    width: 100%;
    max-width: 720px;
    margin: ${theme.spacing(4)} auto;
    padding: 0 ${theme.spacing(2)};
  `,
});

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Whether the current page is one of BROWSER_SCROLL_ROUTES (Grafana may be served under a sub path).
 * A `:param` segment of a route matches any single segment (e.g. the id of the pipeline being edited).
 */
const isBrowserScrollPage = (pathname: string, basePath: string) => {
  const path = pathname.replace(/\/$/, '');
  return BROWSER_SCROLL_ROUTES.some((route) => {
    const routePattern = route.split('/').map((part) => (part.startsWith(':') ? '[^/]+' : escapeRegExp(part))).join('/');
    return new RegExp(`${escapeRegExp(basePath)}/${routePattern}$`).test(path);
  });
};

/** Create/edit pages and the query page: Viewers get a notice instead, with the page they should go back to. */
const EDITOR_ONLY_PAGES: ReadonlyArray<{ pattern: RegExp; listRoute: ROUTES; listLabel: string }> = [
  { pattern: new RegExp(`^${ROUTES.Twins}/new$`), listRoute: ROUTES.Twins, listLabel: 'Twins' },
  { pattern: new RegExp(`^${ROUTES.Things}/new$`), listRoute: ROUTES.Things, listLabel: 'Things' },
  { pattern: new RegExp(`^${ROUTES.Connections}/new$`), listRoute: ROUTES.Connections, listLabel: 'Connections' },
  { pattern: new RegExp(`^${ROUTES.InferencePipelines}/new$`), listRoute: ROUTES.Inference, listLabel: 'Inference Pipelines' },
  { pattern: new RegExp(`^${ROUTES.InferencePipelines}/[^/]+/edit$`), listRoute: ROUTES.Inference, listLabel: 'Inference Pipelines' },
  { pattern: new RegExp(`^${ROUTES.Models}/new$`), listRoute: ROUTES.Models, listLabel: 'Models' },
  // SPARQL queries go out as POST, which the proxy only allows to Editors
  { pattern: new RegExp(`^${ROUTES.Query}$`), listRoute: ROUTES.Overview, listLabel: 'Overview' },
];

/** Notice shown instead of a create/edit page when the user lacks the Editor role. */
function EditorRoleRequired({ listRoute, listLabel }: { listRoute: ROUTES; listLabel: string }) {
  return (
    <Alert severity="warning" title="This action requires the Editor role">
      Your Grafana role is read-only here. Ask an administrator for the Editor role, or go back to{' '}
      <TextLink href={prefixRoute(listRoute)} inline>
        {listLabel}
      </TextLink>
      .
    </Alert>
  );
}

/** Sections that need the Machine Learning services (kMLOps, Inference Pipelines and Bentloy APIs). */
const ML_ROUTE_PREFIXES: readonly ROUTES[] = [ROUTES.Inference, ROUTES.Models];

const isMachineLearningRoute = (pluginRoute: string | undefined): boolean =>
  pluginRoute !== undefined &&
  ML_ROUTE_PREFIXES.some((prefix) => pluginRoute === prefix || pluginRoute.startsWith(`${prefix}/`));

/**
 * Notice shown instead of the Machine Learning pages while the service URLs are not set. Only admins can
 * change the plugin configuration, so the others are told to ask one.
 */
function MachineLearningNotConfigured() {
  const { canConfigure } = getOpenTwinsPermissions();
  return (
    <Alert severity="info" title="Machine Learning is not configured">
      <p>
        Machine Learning is optional. To use it, set all the Machine Learning URLs in the plugin configuration.
      </p>
      {canConfigure ? (
        // assureBaseUrl keeps the link working when Grafana is served under a sub path
        <LinkButton href={locationUtil.assureBaseUrl(PLUGIN_CONFIG_URL)} icon="cog" variant="secondary" size="sm">
          Go to configuration
        </LinkButton>
      ) : (
        <p>Ask a Grafana administrator to enable it in the plugin configuration.</p>
      )}
    </Alert>
  );
}

function getSceneApp() {
  return new SceneApp({
    pages: [
      overviewPage,

      ontologiesPage,

      thingsListPage,
      thingNewFormPage,
      thingsDetailsPage,

      twinsListPage,
      twinNewFormPage,

      connectionsPage,
      connectionDetailsPage,
      connectionNewPage,

      pipelinesListPage,
      pipelineNewFormPage,
      pipelineEditFormPage,
      pipelineDetailsPage,
      trainingNewFormPage,
      modelsPage,

      validationPage,
      sparqlPage
    ],
    urlSyncOptions: {
      updateUrlOnInit: true,
      createBrowserHistorySteps: true,
    },
  });
}

/** Top-level sections served by the SceneApp; any other path inside the plugin has no page to render. */
const KNOWN_SECTIONS = Object.values(ROUTES).map((route) => route.split('/')[0]);

/** Path of the current page relative to the plugin root, or undefined outside the plugin. */
const getPluginRoute = (pathname: string, basePath: string): string | undefined => {
  const pluginPathStart = pathname.indexOf(basePath);
  if (pluginPathStart === -1) {
    return undefined;
  }
  return pathname.slice(pluginPathStart + basePath.length).split('/').filter(Boolean).join('/');
};

/**
 * Where to send a path that the SceneApp cannot render, which would otherwise show a blank page: moved
 * sections go to their new place (keeping the rest of the path), exact paths without a page go to the page
 * that contains them (e.g. the bare pipelines path), section roots without a page of their
 * own go to their first page, and the plugin root or unknown paths (e.g. an old bookmarked `/home`) go to
 * the Overview.
 */
const getRedirectRoute = (pluginRoute: string): string | undefined => {
  const legacyRedirect = LEGACY_ROUTE_REDIRECTS.find(
    ({ from }) => pluginRoute === from || pluginRoute.startsWith(`${from}/`)
  );
  if (legacyRedirect) {
    return legacyRedirect.to + pluginRoute.slice(legacyRedirect.from.length);
  }
  const exactRedirect = EXACT_ROUTE_REDIRECTS.find(({ from }) => pluginRoute === from);
  if (exactRedirect) {
    return exactRedirect.to;
  }
  const navGroup = NAV_GROUPS.find(({ route }) => route === pluginRoute);
  if (navGroup) {
    return navGroup.sections[0].route;
  }
  const section = pluginRoute.split('/')[0];
  return section === '' || !KNOWN_SECTIONS.includes(section) ? ROUTES.Overview : undefined;
};

function AppWithScenes() {
  const scene = useSceneApp(getSceneApp);
  const jsonData = usePluginMeta()?.jsonData as JsonData | undefined;
  const styles = useStyles2(getStyles);
  const basePath = `/a/${pluginJson.id}`;
  const { pathname, search } = useLocation();
  const pluginRoute = getPluginRoute(pathname, basePath);
  const redirectRoute = pluginRoute === undefined ? undefined : getRedirectRoute(pluginRoute);

  if (redirectRoute !== undefined) {
    return <Navigate to={`${prefixRoute(redirectRoute)}${search}`} replace />;
  }

  const showMachineLearningNotice = isMachineLearningRoute(pluginRoute) && !isMachineLearningConfigured(jsonData);
  const editorOnlyPage = getOpenTwinsPermissions().canEdit
    ? undefined
    : EDITOR_ONLY_PAGES.find(({ pattern }) => pluginRoute !== undefined && pattern.test(pluginRoute));
  const showsNotice = showMachineLearningNotice || editorOnlyPage !== undefined;
  // A notice replacing a form is short: letting it shrink the layout would leave Grafana's grey canvas below it
  const browserScroll = !showsNotice && isBrowserScrollPage(pathname, basePath) ? styles.browserScroll : '';

  return (
    <div className={`${styles.appContainer} ${browserScroll} otv2-intial`}>
      <div className={`${styles.appLayout} ${browserScroll}`}>
        {/* Custom Global Navbar */}
        <AppHeader basePath={basePath} />

        {/* Scene Render Area */}
        <div className={`${styles.sceneContainer} ${browserScroll} scene-initial`}>
          {showMachineLearningNotice ? (
            <div className={styles.centeredNotice}>
              <MachineLearningNotConfigured />
            </div>
          ) : editorOnlyPage ? (
            <EditorRoleRequired listRoute={editorOnlyPage.listRoute} listLabel={editorOnlyPage.listLabel} />
          ) : (
            <scene.Component model={scene} />
          )}
        </div>
      </div>
    </div>
  );
}

function App(props: AppRootProps) {
  // Rendering is the only moment the settings are at hand; scenes read them later through this
  rememberPluginJsonData(props.meta?.jsonData as JsonData | undefined);
  return (
    <PluginPropsContext.Provider value={props}>
      <AppWithScenes />
    </PluginPropsContext.Provider>
  );
}

export default App;
