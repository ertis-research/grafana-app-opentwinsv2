import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from '../../../app-constants';
import { PageLayoutType } from '@grafana/data';
import { TwinsListScene } from './TwinsListScene';

function getScene(): EmbeddedScene {
    const scene = new TwinsListScene({});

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

/**
 * Returns the SceneAppPage for the Twins section.
 */
export const twinsListPage = new SceneAppPage({
    title: 'Twins',
    url: prefixRoute(ROUTES.Twins),
    routePath: ROUTES.Twins,
    getScene: () => getScene(),
    layout: PageLayoutType.Canvas
});
