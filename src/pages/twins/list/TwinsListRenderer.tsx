import { SceneComponentProps } from "@grafana/scenes";
import { Button } from "@grafana/ui";
import { GraphScene } from "components/Graph/GraphScene";
import { ListSplitRenderer } from "pages/listsplitview/ListSplitRenderer";
import { ListSplitScene } from "pages/listsplitview/ListSplitScene";
import React from "react";

const TwinInput = (onClickFunc: (e: React.MouseEvent<HTMLButtonElement>) => void) =>(<Button
        onClick={(e) => {onClickFunc(e)}}
        variant="primary"
        style={{height:'100%', width:'100%'}}
        icon="sync"
        aria-label=''
    >Add twin</Button>)

export const TwinsListRenderer = ({model, entity, graphScene}: SceneComponentProps<any> & {entity: string} & {graphScene: GraphScene}) => {
      const typedModel = model as ListSplitScene;
      return <ListSplitRenderer model={typedModel} inputComponent={TwinInput(model.navigateToNew)} viewComponent={<graphScene.Component model={graphScene}/>} entityName={entity}/>
  };
