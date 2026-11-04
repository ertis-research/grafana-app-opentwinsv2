import { SceneComponentProps } from "@grafana/scenes";
import { Button } from "@grafana/ui";
import { ExportButton } from "components/ExportButton/ExportButton";
import { KnowledgeGraphScene } from "components/Graph/knowledgeGraph/KnowledgeGraphScene";
import { ListSplitRenderer } from "pages/listsplitview/ListSplitRenderer";
import React from "react";
import type { TwinsListScene } from "./TwinsListScene";

const TwinInput = (onClickFunc: (e: React.MouseEvent<HTMLButtonElement>) => void) =>(<Button
        onClick={(e) => {onClickFunc(e)}}
        variant="primary"
        style={{height:'100%', width:'100%'}}
        icon="plus"
        aria-label=''
    >Add twin</Button>)

export const TwinsListRenderer = ({model, entity, graphScene}: SceneComponentProps<any> & {entity: string} & {graphScene: KnowledgeGraphScene}) => {
      const typedModel = model as TwinsListScene;
      const { selected } = typedModel.useState();
      const exportButton = <ExportButton itemId={selected} formats={['ttl', 'jsonld', 'nquads']} fetchExport={typedModel.exportTwin}/>;
      return <ListSplitRenderer model={model} inputComponent={TwinInput(model.navigateToNew)} viewComponent={<graphScene.Component model={graphScene}/>} headerActions={exportButton} entityName={entity}/>
  };
