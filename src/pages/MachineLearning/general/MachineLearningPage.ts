import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { prefixRoute } from 'utils/utils.routing';
import { PageLayoutType } from '@grafana/data';

import { MachineLearningScene } from './MachineLearningScene';
import { ROUTES } from 'app-constants';

function getScene(): EmbeddedScene {
  const scene = new MachineLearningScene();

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

export const machineLearningNEWPage = new SceneAppPage({
  title: 'Machine Learning NEW',
  url: prefixRoute(ROUTES.MachineLearningNEW),
  routePath: ROUTES.MachineLearningNEW,
  getScene: () => getScene(),
  layout: PageLayoutType.Canvas,
});

