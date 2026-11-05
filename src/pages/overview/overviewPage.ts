import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from '../../app-constants';
import { PageLayoutType } from '@grafana/data';
import { OverviewScene } from './OverviewScene';

function getScene(): EmbeddedScene {
    return new EmbeddedScene({
        body: new SceneFlexLayout({
            direction: 'column',
            children: [
                new SceneFlexItem({
                    ySizing: 'fill',
                    body: new OverviewScene(),
                }),
            ],
        }),
    });
}

/**
 * Returns the SceneAppPage for the Overview section.
 */
export const overviewPage = new SceneAppPage({
    title: 'Overview',
    url: prefixRoute(ROUTES.Overview),
    routePath: ROUTES.Overview,
    getScene: () => getScene(),
    layout: PageLayoutType.Canvas
});
