import { ROUTES } from '../../app-constants';
import { createListSplitPage } from 'pages/listsplitview/listSplitPage';
import { OntologyScene } from './OntologyScene';

/**
 * Returns the SceneAppPage for the Ontologies section (`/ontologies` and `/ontologies/<ontologyId>`).
 */
export const ontologiesPage = createListSplitPage(
    'Ontologies',
    ROUTES.Ontologies,
    (routeBasePath) => new OntologyScene({}, routeBasePath)
);
