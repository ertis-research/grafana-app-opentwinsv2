import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from "@grafana/scenes";
import { prefixRoute } from "utils/utils.routing";
import { ROUTES } from "../../../app-constants";
import { PageLayoutType } from "@grafana/data";
import { ConnectionDetailsScene } from "./ConnectionDetailsScene";

function getScene(thingId: string): EmbeddedScene {
    const scene = new ConnectionDetailsScene(thingId);

    return new EmbeddedScene({
        body: new SceneFlexLayout({
            direction: 'column',
            children: [
                new SceneFlexItem({
                    ySizing: 'fill',
                    body: scene
                })
            ]
        })
    })
}

export const connectionDetailsPage = new SceneAppPage({
    title: 'Connection Details',
    url: prefixRoute(ROUTES.Connections),
    routePath: ROUTES.Connections + '/:thingId',
    getScene: (routeMatch) => {
        const thingId = (routeMatch.params as { thingId: string }).thingId;
        return getScene(thingId);
    },
    layout: PageLayoutType.Canvas
});
