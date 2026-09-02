import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from '../../../app-constants';
import { PageLayoutType } from '@grafana/data';
import { ThingDetailsScene } from './ThingDetailsScene';


function getScene(thingId: string): EmbeddedScene {
    const scene = new ThingDetailsScene(thingId);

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
export const thingsDetailsPage = new SceneAppPage({
    title: 'Thing Details',
    url: prefixRoute(ROUTES.Things),
    routePath: ROUTES.Things + '/:thingId', // Ruta con parámetro para el ID del Thing
    getScene: (routeMatch) => {
        // Extraemos el parámetro de la URL
        const thingId = (routeMatch.params as { thingId: string }).thingId;
        
        // Se lo pasamos a nuestra función que construye la escena
        return getScene(thingId);
    },
    layout: PageLayoutType.Canvas
});
