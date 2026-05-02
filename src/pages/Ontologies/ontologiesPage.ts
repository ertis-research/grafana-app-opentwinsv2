import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from '../../constants';
import { PageLayoutType } from '@grafana/data';
import { OntologyGraphScene } from './OntologyGraphScene';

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
 * Returns the SceneAppPage for the Ontologies section.
 */
export const ontologiesPage = new SceneAppPage({
    title: 'Ontologies',
    url: prefixRoute(ROUTES.Ontologies),
    routePath: ROUTES.Ontologies,
    getScene: () => getScene(),
    layout: PageLayoutType.Canvas
});
