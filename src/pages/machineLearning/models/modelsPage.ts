import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { PageLayoutType } from '@grafana/data';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from 'app-constants';
import { MachineLearningListScene } from './list/MachineLearningListScene';

function getScene(): EmbeddedScene {
  const modelsList = new MachineLearningListScene();
  return new EmbeddedScene({
    body: new SceneFlexLayout({
      direction: 'column',
      children: [new SceneFlexItem({ ySizing: 'fill', body: modelsList })],
    }),
  });
}

/**
 * Machine Learning models: training, versions, deployments and trial predictions. Listed in the
 * Resources menu under the inference pipelines, which run them.
 */
export const modelsPage = new SceneAppPage({
  title: 'Models',
  url: prefixRoute(ROUTES.Models),
  routePath: ROUTES.Models,
  getScene,
  layout: PageLayoutType.Canvas,
});
