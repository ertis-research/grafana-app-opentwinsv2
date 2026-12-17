import { SceneComponentProps } from "@grafana/scenes";
import { KnowledgeGraphScene } from "components/Graph/knowledgeGraph/KnowledgeGraphScene";
import { ListSplitRenderer } from "pages/listsplitview/ListSplitRenderer";
import React from "react";
import { ExportButton } from "components/ExportButton/ExportButton";
import { ImportButton } from "components/ImportButton/ImportButton";
import type { OntologyScene } from "./OntologyScene";
import { KIND_APPEARANCE } from "pages/overview/OverviewNode";
import { getOpenTwinsPermissions } from "utils/utils.permissions";

export const OntologyRenderer = ({model, entity, graphScene}: SceneComponentProps<any> & {entity: string} & {graphScene: KnowledgeGraphScene}) => {
  const typedModel = model as OntologyScene;
  const state = typedModel.useState();

  // Viewers can still export, but not import ontologies
  const ontologyInput = !getOpenTwinsPermissions().canEdit ? null : (
    <ImportButton
      entityName={entity}
      formats={['ttl']}
      fullWidth
      idDescription="Stored in lowercase."
      onImport={typedModel.importOntology}
    />
  );

  const exportButton = <ExportButton itemId={state.selected} formats={['ttl', 'jsonld']} fetchExport={typedModel.exportOntology}/>;

  return <ListSplitRenderer
    model={model}
    inputComponent={ontologyInput}
    viewComponent={<graphScene.Component model={graphScene}/>}
    headerActions={exportButton}
    entityName={entity}
    unselectedHint="Select an ontology in the list, or import one with Import."
    listTitle="Ontologies"
    listIcon={KIND_APPEARANCE.ontology.icon}
    emptyStateIcon={KIND_APPEARANCE.ontology.icon}
  />
}
