import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { PageLayoutType } from '@grafana/data';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from 'app-constants';
import { SceneMode } from 'pages/things/form/ThingFormScene';
import { pipelineIdFromRoute } from '../pipelineThing';
import { PipelineFormScene } from './PipelineFormScene';

function getScene(pipelineId: string): EmbeddedScene {
  return new EmbeddedScene({
    body: new SceneFlexLayout({
      direction: 'column',
      children: [new SceneFlexItem({ ySizing: 'fill', body: new PipelineFormScene(SceneMode.Edit, pipelineIdFromRoute(pipelineId)) })],
    }),
  });
}

export const pipelineEditFormPage = new SceneAppPage({
  title: 'Edit Inference Pipeline',
  // Distinct from the details page, which shares the route prefix: the app keys its pages by this url
  url: prefixRoute(`${ROUTES.InferencePipelines}/edit`),
  routePath: `${ROUTES.InferencePipelines}/:pipelineId/edit`,
  getScene: (routeMatch) => getScene((routeMatch.params as { pipelineId: string }).pipelineId),
  layout: PageLayoutType.Canvas,
});
