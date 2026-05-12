import React from 'react';
import { SceneApp, useSceneApp } from '@grafana/scenes';
import { AppRootProps, GrafanaTheme2 } from '@grafana/data';
import { PluginPropsContext } from '../../utils/utils.plugin';
import { ontologiesPage } from 'pages/ontologies1/ontologiesPage';
import { AppHeader } from './AppHeader';
import { useStyles2 } from '@grafana/ui';
import { css } from '@emotion/css';
import { overviewPage } from 'pages/overview1/overviewPage';
import { thingsPage } from 'pages/things1/list/thingsListPage';
import { twinsPage } from 'pages/twins1/twinsPage';
import pluginJson from 'plugin.json';
import { thingsDetailsPage } from 'pages/things1/details/thingsDetailsPage';
import { thingNewFormPage } from 'pages/things1/form/thingNewFormPage';
import { machineLearningPage } from 'pages/MachineLearning/machineLearningPage';
// --- Layout Styles ---
const getStyles = (theme: GrafanaTheme2) => ({
  appLayout: css`
    display: flex;
    flex-direction: column;
    height: 100%;
    width: 100%;
    background-color: ${theme.colors.background.primary};
  `,
  sceneContainer: css`
    flex-grow: 1;
    overflow-y: auto;
    position: relative;
  `,
});

function getSceneApp() {
  return new SceneApp({
    pages: [
      overviewPage,
      ontologiesPage,
      thingsPage,
      thingNewFormPage,
      thingsDetailsPage,
      machineLearningPage,
      twinsPage,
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
    <div className={styles.appLayout}>
      {/* Custom Global Navbar */}
      <AppHeader basePath={basePath} />

      {/* Scene Render Area */}
      <div className={styles.sceneContainer}>
        <scene.Component model={scene} />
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
