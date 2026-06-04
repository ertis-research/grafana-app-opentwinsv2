import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { prefixRoute } from 'utils/utils.routing';
import { PageLayoutType } from '@grafana/data';
import { AflowScene } from './AflowScene';

const AFLOW_ROUTE = 'automation-new';

function getScene(): EmbeddedScene {
  const scene = new AflowScene();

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

export const aflowPage = new SceneAppPage({
  title: 'New Automation Rule',
  url: prefixRoute(AFLOW_ROUTE),
  routePath: AFLOW_ROUTE,
  getScene: () => getScene(),
  layout: PageLayoutType.Canvas,
});
