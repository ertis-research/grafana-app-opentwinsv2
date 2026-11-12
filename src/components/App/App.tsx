import React from 'react';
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
import { thingsDetailsPage } from 'pages/things/details/thingsDetailsPage';
import { thingNewFormPage } from 'pages/things/form/thingNewFormPage';
import { machineLearningPage } from 'pages/MachineLearning/machineLearningPage';
import { twinNewFormPage } from 'pages/twins/form/twinNewFormPage';
import { aflowPage } from 'pages/aflow/aflowPage';
import { connectionsPage } from 'pages/connections/list/connectionsListPage';
import { connectionDetailsPage } from 'pages/connections/details/connectionDetailsPage';
import { connectionNewPage } from 'pages/connections/form/connectionNewFormPage';
import { sparqlPage } from 'pages/sparql/SPARQLPage';
import { machineLearningNEWPage } from 'pages/MachineLearning/general/MachineLearningPage';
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
  `
});

function getSceneApp() {
  return new SceneApp({
    pages: [
      overviewPage,

      ontologiesPage,

      thingsListPage,
      thingNewFormPage,
      thingsDetailsPage,

      machineLearningPage,
      machineLearningNEWPage,

      twinsListPage,
      twinNewFormPage,
      aflowPage,

      connectionsPage,
      connectionDetailsPage,
      connectionNewPage,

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

  return (
    <div className={`${styles.appContainer} otv2-intial`}>
      <div className={styles.appLayout}>
        {/* Custom Global Navbar */}
        <AppHeader basePath={basePath} />

        {/* Scene Render Area */}
        <div className={`${styles.sceneContainer} scene-initial`}>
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
