import { getOpenTwinsPermissions } from '../../../src/utils/utils.permissions';

const mockConfig: { bootData?: { user?: { orgRole?: string } } } = {};
jest.mock('@grafana/runtime', () => ({
  config: new Proxy({}, { get: (_target, key) => (mockConfig as Record<string, unknown>)[key as string] }),
}));

const withRole = (orgRole?: string) => {
  mockConfig.bootData = { user: { orgRole } };
};

describe('getOpenTwinsPermissions', () => {
  it('lets a Viewer only read', () => {
    withRole('Viewer');
    expect(getOpenTwinsPermissions()).toEqual({ canEdit: false, canConfigure: false });
  });

  it('lets an Editor edit but not configure', () => {
    withRole('Editor');
    expect(getOpenTwinsPermissions()).toEqual({ canEdit: true, canConfigure: false });
  });

  it('lets an Admin edit and configure', () => {
    withRole('Admin');
    expect(getOpenTwinsPermissions()).toEqual({ canEdit: true, canConfigure: true });
  });

  it('treats a missing or empty role as read-only', () => {
    withRole('');
    expect(getOpenTwinsPermissions()).toEqual({ canEdit: false, canConfigure: false });
    mockConfig.bootData = undefined;
    expect(getOpenTwinsPermissions()).toEqual({ canEdit: false, canConfigure: false });
  });
});
