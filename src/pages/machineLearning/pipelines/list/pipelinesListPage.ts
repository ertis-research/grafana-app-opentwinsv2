import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { PageLayoutType } from '@grafana/data';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from 'app-constants';
import { PipelinesListScene } from './PipelinesListScene';

function getScene(): EmbeddedScene {
  return new EmbeddedScene({
    body: new SceneFlexLayout({
      direction: 'column',
      children: [new SceneFlexItem({ ySizing: 'fill', body: new PipelinesListScene() })],
    }),
  });
}

/** Landing page of the Inference resources: the inference pipelines. */
export const pipelinesListPage = new SceneAppPage({
  title: 'Inference Pipelines',
  url: prefixRoute(ROUTES.Inference),
  routePath: ROUTES.Inference,
  getScene,
  layout: PageLayoutType.Canvas,
});
