import pluginJson from './plugin.json';

export const PLUGIN_BASE_URL = `/a/${pluginJson.id}`;

export enum ROUTES {
  Overview = 'Overview',
  Ontologies = 'Ontologies',
  Things = 'Things',
  Twins = 'Twins',
  MachineLearning = 'Machine-Learning',
}

export const DATASOURCE_REF = {
  uid: 'gdev-testdata',
  type: 'testdata',
};
