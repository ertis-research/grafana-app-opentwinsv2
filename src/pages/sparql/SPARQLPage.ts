import { PageLayoutType } from "@grafana/data";
import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout } from "@grafana/scenes";
import { ROUTES } from "app-constants";
import { prefixRoute } from "utils/utils.routing";
import { SPARQLScene } from "./SPARQLScene";

function getScene(): EmbeddedScene{
    const scene = new SPARQLScene({loadingQuery: false, showQueryMessage: false, queryResult: undefined, showingView: false});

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

export const sparqlPage = new SceneAppPage({
    title: 'SPARQL Queries',
    url: prefixRoute(ROUTES.SPARQL),
    routePath: ROUTES.SPARQL,
    getScene: () => getScene(),
    layout: PageLayoutType.Canvas
})
