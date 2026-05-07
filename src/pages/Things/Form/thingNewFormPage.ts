import { EmbeddedScene, SceneAppPage, SceneFlexLayout, SceneReactObject } from '@grafana/scenes';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from '../../../constants';
import { PageLayoutType } from '@grafana/data';
import { ThingFormScene } from './ThingFormScene';


function getScene(): EmbeddedScene {
    return new EmbeddedScene({
        body: new SceneFlexLayout({
            direction: 'column',
            children: [
                new SceneReactObject({
                    // Pasamos el parámetro a nuestro componente React (si lo usamos)
                    component: () => ThingFormScene({mode: 'create'}),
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
