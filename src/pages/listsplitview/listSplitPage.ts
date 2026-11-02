import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout, SceneObject } from '@grafana/scenes';
import { PageLayoutType } from '@grafana/data';
import { prefixRoute } from 'utils/utils.routing';

/** Name of the optional route parameter holding the selected item id. */
export const LIST_SPLIT_ITEM_ROUTE_PARAM = 'itemId';

/**
 * Builds a SceneAppPage for a list/graph split view whose selected item lives in the URL
 * (`<route>` and `<route>/<id>`).
 *
 * @param createScene Builds the `ListSplitScene`; receives the page base URL, to be forwarded as `routeBasePath`.
 */
export function createListSplitPage(title: string, route: string, createScene: (routeBasePath: string) => SceneObject) {
    const routeBasePath = prefixRoute(route);
    let embeddedScene: EmbeddedScene | undefined;

    return new SceneAppPage({
        title,
        url: routeBasePath,
        routePath: `${route}/:${LIST_SPLIT_ITEM_ROUTE_PARAM}?`,
        // SceneAppPage caches scenes per URL, so every item id would otherwise get a new scene
        // and reload the list. A single instance keeps the list state while switching items.
        getScene: () => {
            embeddedScene ??= new EmbeddedScene({
                body: new SceneFlexLayout({
                    direction: 'column',
                    children: [
                        new SceneFlexItem({
                            ySizing: 'fill',
                            body: createScene(routeBasePath),
                        }),
                    ],
                }),
            });
            return embeddedScene;
        },
        layout: PageLayoutType.Canvas
    });
}
