import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { PageLayoutType } from '@grafana/data';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from 'app-constants';
import { PipelineFormScene } from './PipelineFormScene';

function getScene(): EmbeddedScene {
  return new EmbeddedScene({
    body: new SceneFlexLayout({
      direction: 'column',
      children: [new SceneFlexItem({ ySizing: 'fill', body: new PipelineFormScene() })],
    }),
  });
}

export const pipelineNewFormPage = new SceneAppPage({
  title: 'New Inference Pipeline',
  url: prefixRoute(`${ROUTES.InferencePipelines}/new`),
  routePath: `${ROUTES.InferencePipelines}/new`,
  getScene,
  layout: PageLayoutType.Canvas,
});
