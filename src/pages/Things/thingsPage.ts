import { ThingsRouter } from './ThingsRouter';
import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout, SceneReactObject } from '@grafana/scenes';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from '../../constants';
import { PageLayoutType } from '@grafana/data';

const ThingsRouterWrapper = () => {
    console.log("ThingsRouterWrapper rendered");
    return ThingsRouter({ basePath: prefixRoute(ROUTES.Things) });
};

function getScene(): EmbeddedScene {
    return new EmbeddedScene({
        body: new SceneFlexLayout({
            direction: 'column',
            children: [
                new SceneFlexItem({
                    ySizing: 'fill',
                    body: new SceneReactObject({
                        component: ThingsRouterWrapper
                    })
                }),
            ],
        }),
    });
}

/**
 * Returns the SceneAppPage for the Things section.
 */
export const thingsPage = new SceneAppPage({
    title: 'Things',
    url: prefixRoute(ROUTES.Things),
    routePath: prefixRoute(ROUTES.Things) + '(.*)',
    getScene: () => getScene(),
    layout: PageLayoutType.Canvas
});
