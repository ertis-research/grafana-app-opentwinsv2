import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { prefixRoute } from 'utils/utils.routing';
import { PageLayoutType } from '@grafana/data';
import { ROUTES } from 'app-constants';
import { InferencePipelinesScene } from './InferencePipelinesScene';

function getScene(): EmbeddedScene {
  const scene = new InferencePipelinesScene();

  return new EmbeddedScene({
    body: new SceneFlexLayout({
      direction: 'column',
      children: [
        new SceneFlexItem({
          ySizing: 'fill',
          body: scene,
        }),
      ],
    }),
  });
}

export const inferencePipelinesPage = new SceneAppPage({
  title: 'Inference Pipelines',
  url: prefixRoute(ROUTES.InferencePipelines),
  routePath: ROUTES.InferencePipelines,
  getScene: () => getScene(),
  layout: PageLayoutType.Canvas,
});
