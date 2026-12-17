import { OrgRole } from '@grafana/data';
import { config } from '@grafana/runtime';

/** Capabilities of the current user inside the OpenTwins plugin, derived from the Grafana org role. */
export interface OpenTwinsPermissions {
  /** Create, edit and delete twins, things, connections, pipelines, ontologies and models (Editor or Admin). */
  canEdit: boolean;
  /** Change the plugin configuration, i.e. the service URLs (Admin). */
  canConfigure: boolean;
}

/**
 * Permissions of the signed-in user. They mirror the `reqRole` of the routes in `plugin.json`, which is what really
 * enforces access in the Grafana proxy: the UI only hides what the proxy would reject. A plain function (not a hook)
 * because the role does not change during the session and Scene classes need it too.
 */
export function getOpenTwinsPermissions(): OpenTwinsPermissions {
  const orgRole = config.bootData?.user?.orgRole;
  const isAdmin = orgRole === OrgRole.Admin;
  return { canEdit: isAdmin || orgRole === OrgRole.Editor, canConfigure: isAdmin };
}
