import React from 'react';
import { SceneApp, useSceneApp } from '@grafana/scenes';
import { AppRootProps, GrafanaTheme2 } from '@grafana/data';
import { PluginPropsContext } from '../../utils/utils.plugin';
import { ontologiesPage } from 'pages/Ontologies/ontologiesPage';
import { Navbar } from './AppHeader';
import { useStyles2 } from '@grafana/ui';
import { css } from '@emotion/css';
import { overviewPage } from 'pages/Overview/overviewPage';
import { thingsPage } from 'pages/Things/thingsPage';
import { twinsPage } from 'pages/Twins/twinsPage';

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
    pages: [overviewPage, ontologiesPage, thingsPage, twinsPage],
    urlSyncOptions: {
      updateUrlOnInit: true,
      createBrowserHistorySteps: true,
    },
  });
}

function AppWithScenes() {
  const scene = useSceneApp(getSceneApp);
  const styles = useStyles2(getStyles);

  return (
<div className={styles.appLayout}>
      {/* Custom Global Navbar */}
      <Navbar />
      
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
