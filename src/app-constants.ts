import pluginJson from './plugin.json';

export const PLUGIN_BASE_URL = `/a/${pluginJson.id}`;

/** Configuration page of the plugin (admins only), where the service URLs are set. */
export const PLUGIN_CONFIG_URL = `/plugins/${pluginJson.id}?page=configuration`;

export enum ROUTES {
  Overview = 'overview',
  Things = 'things',
  Twins = 'twins',
  Resources = 'resources',
  Connections = 'resources/connections',
  /** Landing page of the inference resources: the inference pipelines list. */
  Inference = 'resources/inference',
  InferencePipelines = 'resources/inference/pipelines',
  /** Machine Learning models, used by the inference pipelines. */
  Models = 'resources/models',
  Semantics = 'semantics',
  Ontologies = 'semantics/ontologies',
  Validation = 'semantics/validation',
  Query = 'semantics/query'
}

/** Page of a navigation group. */
export interface NavSection {
  route: ROUTES;
  label: string;
  /** Section this one belongs to: it is listed right under it, marked as part of it. */
  parentRoute?: ROUTES;
  /** Only listed for users with the Editor role, because the proxy rejects what the page sends for Viewers. */
  editorOnly?: boolean;
}

/**
 * Sections that group several pages under one header menu. The group route has no page of its own: it
 * redirects to its first section.
 */
export const NAV_GROUPS: ReadonlyArray<{ route: ROUTES; label: string; sections: readonly NavSection[] }> = [
  {
    // Kinds of Resource Things
    route: ROUTES.Resources,
    label: 'Resources',
    sections: [
      { route: ROUTES.Connections, label: 'Connections' },
      { route: ROUTES.Inference, label: 'Inference Pipelines' },
      // The models are what inference pipelines run, so they are listed as part of them
      { route: ROUTES.Models, label: 'Models', parentRoute: ROUTES.Inference },
    ],
  },
  {
    // Conceptual layer: the domain model and the queries over the graphs
    route: ROUTES.Semantics,
    label: 'Semantics',
    sections: [
      { route: ROUTES.Ontologies, label: 'Ontologies' },
      // SPARQL queries are sent with POST, which the proxy only allows to Editors until there is a read-only endpoint
      { route: ROUTES.Query, label: 'Query', editorOnly: true },
    ],
  },
];

/**
 * Sections that moved, so bookmarks and shared links keep working. Each old prefix is replaced by the new
 * one and the rest of the path (e.g. a Thing id) is kept.
 */
export const LEGACY_ROUTE_REDIRECTS: ReadonlyArray<{ from: string; to: ROUTES }> = [
  { from: 'sparql', to: ROUTES.Query },
  { from: 'query', to: ROUTES.Query },
  { from: 'validation', to: ROUTES.Validation },
  { from: 'ontologies', to: ROUTES.Ontologies },
  { from: 'connections', to: ROUTES.Connections },
  { from: 'machine-learning', to: ROUTES.Inference },
  { from: 'resources/inference/models', to: ROUTES.Models },
];

/**
 * Paths that have no page of their own and lead to the page that contains them. Only the exact path is
 * redirected, not its prefix as {@link LEGACY_ROUTE_REDIRECTS} does: the sub-routes of
 * `resources/inference/pipelines` (`/new`, `/:id`, `/:id/edit`) are real pages and must keep working.
 */
export const EXACT_ROUTE_REDIRECTS: ReadonlyArray<{ from: string; to: ROUTES }> = [
  { from: ROUTES.InferencePipelines, to: ROUTES.Inference },
];

/**
 * Pages that grow with their content and scroll with the browser (forms). The rest of the app keeps a
 * fixed height with inner scroll, which the graph and split views need. A `:param` segment matches any id.
 */
export const BROWSER_SCROLL_ROUTES = [
  `${ROUTES.Things}/new`,
  `${ROUTES.Connections}/new`,
  `${ROUTES.InferencePipelines}/new`,
  `${ROUTES.InferencePipelines}/:pipelineId/edit`,
  `${ROUTES.Models}/new`,
];

export const DATASOURCE_REF = {
  uid: 'gdev-testdata',
  type: 'testdata',
};

export const THING_TAB_KEYS = [
  'overview', 
  'properties', 
  'relations', 
  'actions', 
  'events', 
  'subscribedEvents', 
  'rules', 
  'raw'
];

export const CONNECTION_TAB_KEYS = [
  'overview', 'connection', ...THING_TAB_KEYS.filter((tabKey) => tabKey !== 'overview')
];

export const ML_PIPELINE_TAB_KEYS = [
  'overview', 'pipeline', ...THING_TAB_KEYS.filter((tabKey) => tabKey !== 'overview')
];

export type TabKey = string | number | symbol;
