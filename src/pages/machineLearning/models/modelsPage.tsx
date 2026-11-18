import React from 'react';
import { css } from '@emotion/css';
import { GrafanaTheme2, PageLayoutType } from '@grafana/data';
import { locationService } from '@grafana/runtime';
import {
  EmbeddedScene,
  SceneAppPage,
  SceneComponentProps,
  SceneFlexItem,
  SceneFlexLayout,
  SceneObjectBase,
  SceneObjectState,
} from '@grafana/scenes';
import { Button, useStyles2 } from '@grafana/ui';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from 'app-constants';
import { mlUrls } from '../pipelines/pipelineThing';
import { MachineLearningListScene } from './list/MachineLearningListScene';

interface ModelsManagementSceneState extends SceneObjectState {
  modelsList: MachineLearningListScene;
}

/** Model management (experiments, runs and deployments), reached from the pipelines list. */
class ModelsManagementScene extends SceneObjectBase<ModelsManagementSceneState> {
  static Component = ModelsManagementRenderer;
}

function ModelsManagementRenderer({ model }: SceneComponentProps<ModelsManagementScene>) {
  const styles = useStyles2(getStyles);
  const { modelsList } = model.useState();
  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <Button variant="secondary" fill="outline" onClick={() => locationService.push(mlUrls.pipelinesList())}>
          &larr; Back to pipelines
        </Button>
        <h2 className={styles.title}>Machine Learning models</h2>
      </div>
      <div className={styles.body}>
        <modelsList.Component model={modelsList} />
      </div>
    </div>
  );
}

const getStyles = (theme: GrafanaTheme2) => ({
  page: css`
    display: flex;
    flex-direction: column;
    flex: 1 1 0;
    min-height: 0;
    gap: ${theme.spacing(2)};
  `,
  header: css`
    display: flex;
    flex-direction: row !important;
    flex: none !important;
    align-items: center;
    gap: ${theme.spacing(2)};
  `,
  title: css`
    margin: 0;
  `,
  // Same panel the models view had inside the former Machine Learning tabs
  body: css`
    display: flex;
    flex-direction: column;
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    background: ${theme.colors.background.secondary};
    border: 1px solid ${theme.colors.border.weak};
    border-radius: ${theme.shape.radius.default};
    padding: 10px;
  `,
});

function getScene(): EmbeddedScene {
  const modelsList = new MachineLearningListScene({
    runs: [],
    models: [],
    operations: [],
    isOperationsOpen: false,
    isDeleteOpen: false,
    deploying: false,
    inferring: false,
  });
  return new EmbeddedScene({
    body: new SceneFlexLayout({
      direction: 'column',
      children: [new SceneFlexItem({ ySizing: 'fill', body: new ModelsManagementScene({ modelsList }) })],
    }),
  });
}

export const modelsPage = new SceneAppPage({
  title: 'Machine Learning models',
  url: prefixRoute(ROUTES.InferenceModels),
  routePath: ROUTES.InferenceModels,
  getScene,
  layout: PageLayoutType.Canvas,
});
