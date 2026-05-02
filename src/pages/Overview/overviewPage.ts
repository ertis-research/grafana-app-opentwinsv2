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
 * Returns the SceneAppPage for the Overview section.
 */
export const overviewPage = new SceneAppPage({
    title: 'Overview',
    url: prefixRoute(ROUTES.Overview),
    routePath: ROUTES.Overview,
    getScene: () => getScene(),
    layout: PageLayoutType.Canvas
});
