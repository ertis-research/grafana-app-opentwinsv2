import { buildDeployedModelOptions } from 'pages/machineLearning/pipelines/form/pipelineFormData';
import type { DeployedModel } from 'services/bentloyService';
import type { Run } from 'services/mlServices';

const deployment = (name: string, experimentName?: string | null, runId?: string | null): DeployedModel =>
  ({ id: `bentloy-model-${name}`, inferredModelName: name, experimentName, runId } as unknown as DeployedModel);

jest.mock('@grafana/runtime', () => ({
  getBackendSrv: jest.fn(),
  getAppEvents: jest.fn(() => ({ publish: jest.fn() })),
}));

// Newest first, like the kMLOps list: run-a is version 1
const runs = [{ id: 'run-b' }, { id: 'run-a' }] as Run[];

describe('buildDeployedModelOptions', () => {
  it('describes each deployment with its model and version', () => {
    const options = buildDeployedModelOptions([deployment('d1', 'exp', 'run-a')], { exp: runs });
    expect(options).toEqual([{ label: 'd1', value: 'd1', description: 'exp · Version 1' }]);
  });

  it('falls back to the model name when runs are missing or the run is unknown', () => {
    expect(buildDeployedModelOptions([deployment('d1', 'exp', 'run-a')])[0].description).toBe('exp');
    expect(buildDeployedModelOptions([deployment('d1', 'exp', 'gone')], { exp: runs })[0].description).toBe('exp');
  });

  it('has no description without experiment and keeps values unique', () => {
    const options = buildDeployedModelOptions([deployment('d1'), deployment('d1', 'exp', 'run-a')]);
    expect(options).toEqual([{ label: 'd1', value: 'd1', description: undefined }]);
  });

  it('sorts by model then version', () => {
    const options = buildDeployedModelOptions([deployment('x', 'exp', 'run-b'), deployment('y', 'exp', 'run-a')], { exp: runs });
    expect(options.map((option) => option.value)).toEqual(['y', 'x']);
  });
});
