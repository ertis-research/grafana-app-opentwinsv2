import { EmbeddedScene, SceneAppPage,  SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from '../../../app-constants';
import { PageLayoutType } from '@grafana/data';
import { ThingListScene } from './ThingsListScene';


function getScene(): EmbeddedScene {
    const scene = new ThingListScene();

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
 * Returns the SceneAppPage for the Things section.
 */
export const thingsListPage = new SceneAppPage({
    title: 'Things',
    url: prefixRoute(ROUTES.Things),
    routePath: ROUTES.Things,
    getScene: () => getScene(),
    layout: PageLayoutType.Canvas,
});
