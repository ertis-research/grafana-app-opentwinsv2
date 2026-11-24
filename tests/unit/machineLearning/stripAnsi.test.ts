import { stripAnsi } from 'pages/machineLearning/models/list/LogsPanel';

// LogsPanel imports the API client, which needs the Grafana runtime; only the pure helper is tested here
jest.mock('@grafana/runtime', () => ({
  getBackendSrv: jest.fn(),
  getAppEvents: jest.fn(() => ({ publish: jest.fn() })),
}));

describe('stripAnsi', () => {
  it('removes colour sequences and keeps the text', () => {
    expect(stripAnsi('\u001b[36mINFO \u001b[0m Retrieving image')).toBe('INFO  Retrieving image');
  });

  it('removes compound and cursor sequences', () => {
    expect(stripAnsi('\u001b[1;31merror\u001b[0m\u001b[2K done')).toBe('error done');
  });

  it('leaves plain text untouched', () => {
    expect(stripAnsi('[kaniko] pushing 100%')).toBe('[kaniko] pushing 100%');
  });
});
