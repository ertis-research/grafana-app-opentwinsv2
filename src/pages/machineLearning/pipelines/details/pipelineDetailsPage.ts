import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { PageLayoutType } from '@grafana/data';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from 'app-constants';
import { PipelineDetailsScene } from './PipelineDetailsScene';

function getScene(pipelineId: string): EmbeddedScene {
  return new EmbeddedScene({
    body: new SceneFlexLayout({
      direction: 'column',
      children: [new SceneFlexItem({ ySizing: 'fill', body: new PipelineDetailsScene(pipelineId) })],
    }),
  });
}

export const pipelineDetailsPage = new SceneAppPage({
  title: 'Inference Pipeline Details',
  url: prefixRoute(ROUTES.InferencePipelines),
  routePath: `${ROUTES.InferencePipelines}/:pipelineId`,
  getScene: (routeMatch) => getScene((routeMatch.params as { pipelineId: string }).pipelineId),
  layout: PageLayoutType.Canvas,
});
