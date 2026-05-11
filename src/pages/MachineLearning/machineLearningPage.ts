import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { prefixRoute } from 'utils/utils.routing';
import { PageLayoutType } from '@grafana/data';

import { MachineLearningScene } from './MachineLearningScene';

// Nota: el menú enlaza a `${basePath}/machine-learning`, así que usamos esa misma ruta
const MACHINE_LEARNING_ROUTE = 'machine-learning';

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

export const machineLearningPage = new SceneAppPage({
  title: 'Machine Learning',
  url: prefixRoute(MACHINE_LEARNING_ROUTE),
  routePath: MACHINE_LEARNING_ROUTE,
  getScene: () => getScene(),
  layout: PageLayoutType.Canvas,
});

