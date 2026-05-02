import { SceneAppPage } from '@grafana/scenes';
import { getOntologiesScene } from './ontologiesScene';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from '../../constants';
import { PageLayoutType } from '@grafana/data';

/**
 * Returns the SceneAppPage for the Ontologies section.
 */

export const ontologiesPage = new SceneAppPage({
    title: 'Ontologies',
    url: prefixRoute(ROUTES.Ontologies),
    routePath: ROUTES.Ontologies,
    getScene: () => getOntologiesScene(),
    layout: PageLayoutType.Canvas
});
