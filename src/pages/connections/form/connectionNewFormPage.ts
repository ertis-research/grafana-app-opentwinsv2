import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from "@grafana/scenes";
import { ConnectionFormScene } from "./ConnectionFormScene";
import { prefixRoute } from "utils/utils.routing";
import { PageLayoutType } from "@grafana/data";
import { ROUTES } from "../../../app-constants";
import { SceneMode } from "pages/things/form/ThingFormScene";

function getScene(): EmbeddedScene {
    const scene = new ConnectionFormScene(SceneMode.Create); //TODO: Manage to edit?

    return new EmbeddedScene({
        body: new SceneFlexLayout({
            direction: 'column',
            children: [
                new SceneFlexItem({
                    ySizing: 'fill',
                    body: scene,
                }),
            ],
        }),
    });
}

export const connectionNewPage = new SceneAppPage({
    title: 'Connection Form',
    url: prefixRoute(ROUTES.Connections),
    routePath: ROUTES.Connections + '/new',
    getScene: getScene,
    layout: PageLayoutType.Canvas
})
