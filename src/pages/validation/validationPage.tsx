import React from 'react';
import { PageLayoutType } from '@grafana/data';
import { EmbeddedScene, SceneAppPage, SceneFlexItem, SceneFlexLayout, SceneReactObject } from '@grafana/scenes';
import { EmptyState } from '@grafana/ui';
import { ROUTES } from 'app-constants';
import { prefixRoute } from 'utils/utils.routing';

/** Placeholder until shapes graphs (SHACL) can be managed and used to validate the knowledge graphs. */
const ValidationPlaceholder = () => (
  <EmptyState variant="not-found" message="Validation is coming soon">
    Here you will be able to define shapes graphs and validate twins and ontologies against them.
  </EmptyState>
);

function getScene(): EmbeddedScene {
  return new EmbeddedScene({
    body: new SceneFlexLayout({
      direction: 'column',
      children: [new SceneFlexItem({ ySizing: 'fill', body: new SceneReactObject({ component: ValidationPlaceholder }) })],
    }),
  });
}

/**
 * Validation section: checks the knowledge graphs against shapes graphs.
 * Deliberately hidden from the menus until it is implemented (the route stays registered). To list it
 * again, add it back to NAV_GROUPS in app-constants.ts and to `includes` in plugin.json.
 */
export const validationPage = new SceneAppPage({
  title: 'Validation',
  url: prefixRoute(ROUTES.Validation),
  routePath: ROUTES.Validation,
  getScene,
  layout: PageLayoutType.Canvas,
});
