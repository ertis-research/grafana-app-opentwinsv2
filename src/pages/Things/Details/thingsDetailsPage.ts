import { EmbeddedScene, SceneAppPage, SceneFlexLayout, SceneReactObject } from '@grafana/scenes';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from '../../../constants';
import { PageLayoutType } from '@grafana/data';
import { ThingDetailsScene } from './ThingDetailsScene';


function getScene(thingId: string): EmbeddedScene {
    return new EmbeddedScene({
        body: new SceneFlexLayout({
            direction: 'column',
            children: [
                new SceneReactObject({
                    // Pasamos el parámetro a nuestro componente React (si lo usamos)
                    component: () => ThingDetailsScene({ thingId }),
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
    layout: PageLayoutType.Canvas,
});
