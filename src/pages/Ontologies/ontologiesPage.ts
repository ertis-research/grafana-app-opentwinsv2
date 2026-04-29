import { SceneAppPage } from '@grafana/scenes';
import { getOntologiesScene } from './ontologiesScene';
import { prefixRoute } from 'utils/utils.routing';
import { ROUTES } from '../../constants';

/**
 * Returns the SceneAppPage for the Ontologies section.
 *
 * @param pluginApiUrl - The base URL of the ontology API, as configured in the plugin settings.
 */
export const ontologiesPage = (pluginApiUrl: string) => new SceneAppPage({
    title: 'Ontologies',
    subTitle: 'Browse and explore knowledge graph ontologies from your configured API',
    url: prefixRoute(ROUTES.Ontologies),
    routePath: ROUTES.Ontologies,
    getScene: () => getOntologiesScene(pluginApiUrl),
});
