import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from "@grafana/scenes";
import { ConnectionsListScene } from "./ConnectionsListScene";
import { prefixRoute } from "utils/utils.routing";
import { ROUTES } from "../../../app-constants";
import { PageLayoutType } from "@grafana/data";

function getScene(): EmbeddedScene {
    const scene = new ConnectionsListScene();

    return new EmbeddedScene({
        body: new SceneFlexLayout({
            direction: 'column',
            children: [
                new SceneFlexItem({
                    ySizing: 'fill',
                    body: scene,
                })
            ]
        })
    });
}

export const connectionsPage = new SceneAppPage({
    title: 'Connections',
    url: prefixRoute(ROUTES.Connections),
    routePath: ROUTES.Connections,
    getScene: () => getScene(),
    layout: PageLayoutType.Canvas
})
