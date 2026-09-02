import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from '../../app-constants';
import { PageLayoutType } from '@grafana/data';
import { OntologyScene } from 'pages/ontologies/OntologyScene';

function getScene(): EmbeddedScene {
    const graphScene = new OntologyScene({});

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
