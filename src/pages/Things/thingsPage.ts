import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from '../../constants';
import { PageLayoutType } from '@grafana/data';
import { OntologyGraphScene } from 'pages/Ontologies/OntologyGraphScene';

function getScene(): EmbeddedScene {
    const graphScene = new OntologyGraphScene();

    return new EmbeddedScene({
        body: new SceneFlexLayout({
            direction: 'column',
            children: [
                new SceneFlexItem({
                    ySizing: 'fill',
                    body: graphScene,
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
    routePath: ROUTES.Things,
    getScene: () => getScene(),
    layout: PageLayoutType.Canvas
});
