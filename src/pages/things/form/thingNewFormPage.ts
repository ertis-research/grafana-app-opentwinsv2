import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from '../../../app-constants';
import { PageLayoutType } from '@grafana/data';
import { SceneMode, ThingFormScene } from './ThingFormScene';


function getScene(): EmbeddedScene {
    const scene = new ThingFormScene(SceneMode.Create);
    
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
export const thingNewFormPage = new SceneAppPage({
    title: 'Thing Form',
    url: prefixRoute(ROUTES.Things),
    routePath: ROUTES.Things + '/new',
    getScene: getScene,
    layout: PageLayoutType.Canvas,
});
