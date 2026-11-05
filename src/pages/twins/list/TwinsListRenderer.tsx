import { SceneComponentProps } from "@grafana/scenes";
import { Button } from "@grafana/ui";
import { ExportButton } from "components/ExportButton/ExportButton";
import { ImportButton } from "components/ImportButton/ImportButton";
import { KnowledgeGraphScene } from "components/Graph/knowledgeGraph/KnowledgeGraphScene";
import { ListSplitRenderer } from "pages/listsplitview/ListSplitRenderer";
import React from "react";
import type { TwinsListScene } from "./TwinsListScene";

export const TwinsListRenderer = ({model, entity, graphScene}: SceneComponentProps<any> & {entity: string} & {graphScene: KnowledgeGraphScene}) => {
      const typedModel = model as TwinsListScene;
      const { selected } = typedModel.useState();
      const exportButton = <ExportButton itemId={selected} formats={['ttl', 'jsonld', 'nquads']} fetchExport={typedModel.exportTwin}/>;
      const twinInput = (
        // Creating from scratch is the main flow, so Create takes the remaining width and Import stays compact
        <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
          <Button variant="primary" icon="plus" style={{ flex: 1 }} onClick={(e) => typedModel.navigateToNew(e)}>Create</Button>
          <ImportButton entityName={entity} formats={['ttl']} allowShapeValidation requireUrnId onImport={typedModel.importTwin}/>
        </div>
      );
      return <ListSplitRenderer model={model} inputComponent={twinInput} viewComponent={<graphScene.Component model={graphScene}/>} headerActions={exportButton} entityName={entity}/>
  };
