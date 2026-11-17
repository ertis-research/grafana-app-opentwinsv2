import pluginJson from './plugin.json';

export const PLUGIN_BASE_URL = `/a/${pluginJson.id}`;

export enum ROUTES {
  Overview = 'overview',
  Ontologies = 'ontologies',
  Things = 'things',
  Twins = 'twins',
  MachineLearning = 'machine-learning',
  MLPipelines = 'machine-learning/pipelines',
  MLModels = 'machine-learning/models',
  Connections = 'connections',
  SPARQL = 'sparql'
}

/**
 * Pages that grow with their content and scroll with the browser (forms). The rest of the app keeps a
 * fixed height with inner scroll, which the graph and split views need.
 */
export const BROWSER_SCROLL_ROUTES = [
  `${ROUTES.Things}/new`,
  `${ROUTES.Connections}/new`,
  `${ROUTES.MLPipelines}/new`,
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
  ...THING_TAB_KEYS, 'kubernetes'
];

export const ML_PIPELINE_TAB_KEYS = [
  'pipeline', ...THING_TAB_KEYS
];

export type TabKey = string | number | symbol;
