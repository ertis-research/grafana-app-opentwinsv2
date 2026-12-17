import { SceneComponentProps } from "@grafana/scenes";
import { Button } from "@grafana/ui";
import { ExportButton } from "components/ExportButton/ExportButton";
import { ImportButton } from "components/ImportButton/ImportButton";
import { KnowledgeGraphScene } from "components/Graph/knowledgeGraph/KnowledgeGraphScene";
import { ListSplitRenderer } from "pages/listsplitview/ListSplitRenderer";
import React from "react";
import { KIND_APPEARANCE } from "pages/overview/OverviewNode";
import type { TwinsListScene } from "./TwinsListScene";
import { getOpenTwinsPermissions } from "utils/utils.permissions";

export const TwinsListRenderer = ({model, entity, graphScene}: SceneComponentProps<any> & {entity: string} & {graphScene: KnowledgeGraphScene}) => {
      const typedModel = model as TwinsListScene;
      const { selected } = typedModel.useState();
      const exportButton = <ExportButton itemId={selected} formats={['ttl', 'jsonld', 'nquads']} fetchExport={typedModel.exportTwin}/>;
      // Viewers can still export, but not create or import twins
      const twinInput = !getOpenTwinsPermissions().canEdit ? null : (
        // Creating from scratch is the main flow, so Add twin takes the remaining width and Import stays compact
        <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
          <Button variant="primary" icon="plus" style={{ flex: 1 }} onClick={(e) => typedModel.navigateToNew(e)}>Add twin</Button>
          <ImportButton entityName={entity} formats={['ttl']} allowShapeValidation requireUrnId onImport={typedModel.importTwin}/>
        </div>
      );
      return <ListSplitRenderer model={model} inputComponent={twinInput} viewComponent={<graphScene.Component model={graphScene}/>} headerActions={exportButton} entityName={entity} unselectedHint="Select a twin in the list, or create a new one with Add twin or Import." listTitle="Twins" listIcon={KIND_APPEARANCE.twin.icon} emptyStateIcon={KIND_APPEARANCE.twin.icon}/>
  };
