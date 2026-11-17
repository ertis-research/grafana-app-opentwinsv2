import React from 'react';
import { useLocation } from 'react-router-dom';
import { SceneApp, useSceneApp } from '@grafana/scenes';
import { AppRootProps, GrafanaTheme2 } from '@grafana/data';
import { PluginPropsContext } from '../../utils/utils.plugin';
import { ontologiesPage } from 'pages/ontologies/ontologiesPage';
import { AppHeader } from './AppHeader';
import { useStyles2 } from '@grafana/ui';
import { css } from '@emotion/css';
import { overviewPage } from 'pages/overview/overviewPage';
import { thingsListPage } from 'pages/things/list/thingsListPage';
import { twinsListPage } from 'pages/twins/list/twinsListPage';
import pluginJson from 'plugin.json';
import { BROWSER_SCROLL_ROUTES } from 'app-constants';
import { thingsDetailsPage } from 'pages/things/details/thingsDetailsPage';
import { thingNewFormPage } from 'pages/things/form/thingNewFormPage';
import { twinNewFormPage } from 'pages/twins/form/twinNewFormPage';
import { connectionsPage } from 'pages/connections/list/connectionsListPage';
import { connectionDetailsPage } from 'pages/connections/details/connectionDetailsPage';
import { connectionNewPage } from 'pages/connections/form/connectionNewFormPage';
import { sparqlPage } from 'pages/sparql/SPARQLPage';
import { pipelinesListPage } from 'pages/machineLearning/pipelines/list/pipelinesListPage';
import { pipelineNewFormPage } from 'pages/machineLearning/pipelines/form/pipelineNewFormPage';
import { pipelineDetailsPage } from 'pages/machineLearning/pipelines/details/pipelineDetailsPage';
import { modelsPage } from 'pages/machineLearning/models/modelsPage';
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

    & div:not(.otv2-intial, .otv2-intial *){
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
});

/** Whether the current page is one of BROWSER_SCROLL_ROUTES (Grafana may be served under a sub path). */
const isBrowserScrollPage = (pathname: string, basePath: string) =>
  BROWSER_SCROLL_ROUTES.some((route) => pathname.replace(/\/$/, '').endsWith(`${basePath}/${route}`));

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
      pipelineDetailsPage,
      modelsPage,

      sparqlPage
    ],
    urlSyncOptions: {
      updateUrlOnInit: true,
      createBrowserHistorySteps: true,
    },
  });
}

function AppWithScenes() {
  const scene = useSceneApp(getSceneApp);
  const styles = useStyles2(getStyles);
  const basePath = `/a/${pluginJson.id}`;
  const { pathname } = useLocation();
  const browserScroll = isBrowserScrollPage(pathname, basePath) ? styles.browserScroll : '';

  return (
    <div className={`${styles.appContainer} ${browserScroll} otv2-intial`}>
      <div className={`${styles.appLayout} ${browserScroll}`}>
        {/* Custom Global Navbar */}
        <AppHeader basePath={basePath} />

        {/* Scene Render Area */}
        <div className={`${styles.sceneContainer} ${browserScroll} scene-initial`}>
          <scene.Component model={scene} />
        </div>
      </div>
    </div>
  );
}

function App(props: AppRootProps) {
  return (
    <PluginPropsContext.Provider value={props}>
      <AppWithScenes />
    </PluginPropsContext.Provider>
  );
}

export default App;
