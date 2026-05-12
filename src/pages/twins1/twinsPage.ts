import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from '@grafana/scenes';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from '../../constants';
import { PageLayoutType } from '@grafana/data';
import { OntologyScene } from 'pages/ontologies1/OntologyScene';

function getScene(): EmbeddedScene {
    const graphScene = new OntologyScene();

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
 * Returns the SceneAppPage for the Twins section.
 */
export const twinsPage = new SceneAppPage({
    title: 'Twins',
    url: prefixRoute(ROUTES.Twins),
    routePath: ROUTES.Twins,
    getScene: () => getScene(),
    layout: PageLayoutType.Canvas
});
