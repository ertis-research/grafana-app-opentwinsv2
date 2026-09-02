import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from '../../../app-constants';
import { PageLayoutType } from '@grafana/data';
import { TwinFormScene } from './TwinFormScene';

function getScene(): EmbeddedScene {
    const scene = new TwinFormScene();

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
export const twinNewFormPage = new SceneAppPage({
    title: 'Twins',
    url: prefixRoute(ROUTES.Twins),
    routePath: ROUTES.Twins + '/new',
    getScene: () => getScene(),
    layout: PageLayoutType.Canvas
});
