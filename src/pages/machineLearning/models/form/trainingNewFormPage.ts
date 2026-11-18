import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { PageLayoutType } from '@grafana/data';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from 'app-constants';
import { TrainingFormScene } from './TrainingFormScene';

function getScene(): EmbeddedScene {
  return new EmbeddedScene({
    body: new SceneFlexLayout({
      direction: 'column',
      children: [new SceneFlexItem({ ySizing: 'fill', body: new TrainingFormScene() })],
    }),
  });
}

/** Training of a new Machine Learning model, reached from the "New" button of the models view. */
export const trainingNewFormPage = new SceneAppPage({
  title: 'New model',
  url: prefixRoute(`${ROUTES.InferenceModels}/new`),
  routePath: `${ROUTES.InferenceModels}/new`,
  getScene,
  layout: PageLayoutType.Canvas,
});
