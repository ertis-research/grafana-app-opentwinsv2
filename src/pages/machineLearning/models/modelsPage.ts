import { ROUTES } from 'app-constants';
import { createListSplitPage } from 'pages/listsplitview/listSplitPage';
import { MachineLearningListScene } from './list/MachineLearningListScene';

/**
 * Machine Learning models: training, versions, deployments and trial predictions
 * (`resources/models` and `resources/models/<experimentName>`). Listed in the Resources menu under the
 * inference pipelines, which run them.
 */
export const modelsPage = createListSplitPage(
  'Models',
  ROUTES.Models,
  (routeBasePath) => new MachineLearningListScene({}, routeBasePath)
);
