import { ROUTES } from '../../../app-constants';
import { createListSplitPage } from 'pages/listsplitview/listSplitPage';
import { TwinsListScene } from './TwinsListScene';

/**
 * Returns the SceneAppPage for the Twins section (`/twins` and `/twins/<twinId>`).
 */
export const twinsListPage = createListSplitPage(
    'Twins',
    ROUTES.Twins,
    (routeBasePath) => new TwinsListScene({}, routeBasePath)
);
