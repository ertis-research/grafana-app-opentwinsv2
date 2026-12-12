import { locationService } from '@grafana/runtime';
import { PLUGIN_BASE_URL } from '../app-constants';

/** What the history Grafana exposes (history v4) gives each listener; its own types are not installed. */
interface HistoryLocation {
  key?: string;
  pathname: string;
}
type HistoryAction = 'PUSH' | 'POP' | 'REPLACE';

/** One entry of the browser history, as far as this page load has seen it. */
interface VisitedEntry {
  /** Key the history library gives each entry; undefined for the entry the page was loaded on. */
  key?: string;
  pathname: string;
}

/**
 * The browser does not let pages read their history, so the plugin mirrors the entries it sees being added in this
 * page load. Anything before the page was loaded (a link, a reload, a new tab) is unknown, and therefore never
 * treated as a page of the plugin.
 */
const visitedEntries: VisitedEntry[] = [];
let currentEntryIndex = -1;
let isTracking = false;

const toEntry = (location: HistoryLocation): VisitedEntry => ({ key: location.key, pathname: location.pathname });

const isPluginPath = (pathname: string) => pathname === PLUGIN_BASE_URL || pathname.startsWith(`${PLUGIN_BASE_URL}/`);

/** Starts mirroring the browser history; call it once, when the plugin loads, before any navigation inside it. */
export function trackPluginHistory(): void {
  if (isTracking) {
    return;
  }
  isTracking = true;
  const history = locationService.getHistory();
  visitedEntries.push(toEntry(history.location));
  currentEntryIndex = 0;

  history.listen((location: HistoryLocation, action: HistoryAction) => {
    if (action === 'PUSH') {
      // A new entry drops every entry that was ahead of the current one (the browser forgets them too)
      visitedEntries.splice(currentEntryIndex + 1, visitedEntries.length, toEntry(location));
      currentEntryIndex++;
    } else if (action === 'REPLACE') {
      visitedEntries[currentEntryIndex] = toEntry(location);
    } else {
      // Back/forward buttons: find where the user landed; an entry never seen means the mirror is lost, so start over
      const landedIndex = visitedEntries.findIndex((entry) => entry.key === location.key);
      if (landedIndex === -1) {
        visitedEntries.splice(0, visitedEntries.length, toEntry(location));
        currentEntryIndex = 0;
      } else {
        currentEntryIndex = landedIndex;
      }
    }
  });
}

/**
 * Goes back to the previous page of the plugin when there is one in the history, so the user returns to where they
 * came from (e.g. the Twin that linked to a Thing). Otherwise, or when the previous page is outside the plugin, it
 * goes to `fallbackRoute`, so a page opened from a link, a reload or a new tab never sends the user out of the plugin.
 *
 * Earlier entries of the same page are skipped: Scenes adds one for each tab or URL state change, and "back" must
 * leave the page, not undo its last tab change.
 */
export function navigateBack(fallbackRoute: string): void {
  const currentPathname = locationService.getLocation().pathname;
  let previousPageIndex = currentEntryIndex - 1;
  while (previousPageIndex >= 0 && visitedEntries[previousPageIndex].pathname === currentPathname) {
    previousPageIndex--;
  }
  if (previousPageIndex >= 0 && isPluginPath(visitedEntries[previousPageIndex].pathname)) {
    locationService.getHistory().go(previousPageIndex - currentEntryIndex);
  } else {
    locationService.push(fallbackRoute);
  }
}
