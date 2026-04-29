import {
    EmbeddedScene,
    SceneFlexLayout,
    SceneFlexItem,
    SceneVariableSet,
    CustomVariable,
    SceneControlsSpacer,
    VariableValueSelectors,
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
export function getOntologiesScene(pluginApiUrl: string): EmbeddedScene {
    // Placeholder variable – OntologyGraphScene will hydrate the options once
    // it fetches the list of available ontology IDs from the API.
    const ontologyIdVariable = new CustomVariable({
        name: 'ontologyId',
        label: 'Ontology',
        description: 'Select an ontology to visualise',
        value: '',
        query: '', // populated dynamically by OntologyGraphScene
        isMulti: false,
        includeAll: false,
    });

    const graphScene = new OntologyGraphScene({ pluginApiUrl });

    return new EmbeddedScene({
        $variables: new SceneVariableSet({ variables: [ontologyIdVariable] }),
        controls: [new VariableValueSelectors({}), new SceneControlsSpacer()],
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
