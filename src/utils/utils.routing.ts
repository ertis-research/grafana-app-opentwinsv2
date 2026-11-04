import { locationUtil } from '@grafana/data';
import { PLUGIN_BASE_URL, ROUTES } from '../app-constants';

// Prefixes the route with the base URL of the plugin
export function prefixRoute(route: string): string {
  return `${PLUGIN_BASE_URL}/${route}`;
}

/** Full URL (with Grafana's sub path) of the details page of a Thing, for links opened in a new tab. */
export function thingOverviewUrl(thingId: string): string {
  return locationUtil.assureBaseUrl(prefixRoute(`${ROUTES.Things}/${encodeURIComponent(thingId)}`));
}
