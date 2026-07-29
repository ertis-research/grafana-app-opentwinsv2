import pluginJson from './plugin.json';

export const PLUGIN_BASE_URL = `/a/${pluginJson.id}`;

export enum ROUTES {
  Overview = 'Overview',
  Ontologies = 'Ontologies',
  Things = 'Things',
  Twins = 'Twins',
  MachineLearning = 'Machine-Learning',
  Connections = 'Connections'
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
] as const;

export const CONNECTION_TAB_KEYS = [
  ...THING_TAB_KEYS, 'kubernetes'
] as const;

export type TabKey = string | number | symbol;