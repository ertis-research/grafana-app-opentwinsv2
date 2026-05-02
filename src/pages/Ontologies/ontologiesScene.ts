import {
    EmbeddedScene,
    SceneFlexLayout,
    SceneFlexItem
} from '@grafana/scenes';
import { OntologyGraphScene } from './OntologyGraphScene';

/**
 * Builds the top-level EmbeddedScene for the Ontologies page.
 *
 * Layout:
 *  - Top bar: a CustomVariable dropdown listing all ontology IDs fetched
 *    from the API.  The variable is populated lazily on first render by the
 *    OntologyGraphScene itself so we don't block scene construction.
 *  - Body: OntologyGraphScene, a SceneObjectBase that renders the interactive
 *    force-directed graph and reacts to variable changes.
 *
 * @param pluginApiUrl - Base URL of the ontology API (e.g. "https://api.example.com").
 */
export function getOntologiesScene(): EmbeddedScene {
    const graphScene = new OntologyGraphScene();

    return new EmbeddedScene({
        body: new SceneFlexLayout({
            direction: 'column',
            children: [
                new SceneFlexItem({
                    // Let the graph fill all available vertical space
                    ySizing: 'fill',
                    body: graphScene,
                }),
            ],
        }),
    });
}
