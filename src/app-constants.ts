import pluginJson from './plugin.json';

export const PLUGIN_BASE_URL = `/a/${pluginJson.id}`;

export enum ROUTES {
  Overview = 'overview',
  Ontologies = 'ontologies',
  Things = 'things',
  Twins = 'twins',
  MachineLearning = 'machine-learning',
  InferencePipelines = 'machine-learning/inference-pipelines',
  Connections = 'connections',
  SPARQL = 'sparql'
}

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

export const THING_FORM_TAB_KEYS = [
  'thingDescription'
];

export const CONNECTION_FORM_TAB_KEYS = [
  ...THING_FORM_TAB_KEYS, 'kafka', 'mqtt'
]

export const ML_TAB_KEYS = [
  'machineLearning', 'inferencePipelines'
]

export type TabKey = string | number | symbol;
