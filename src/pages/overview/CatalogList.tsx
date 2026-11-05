import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Icon, IconButton, IconName, Input, Spinner, useStyles2 } from '@grafana/ui';
import { describeApiError } from 'services/baseClient';
import { getOverviewStyles } from './overview.styles';

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

export interface CatalogPageParams {
  page: number;
  pageSize: number;
  search: string;
}

/** Result of fetching one page: its items, or the error to show. */
interface PageOutcome<T> {
  page: number;
  items?: T[];
  error?: string;
}

export interface CatalogListProps<T> {
  title: string;
  icon: IconName;
  /** Plural used in the search placeholder, e.g. "twins". */
  itemsName: string;
  fetchPage: (params: CatalogPageParams, signal: AbortSignal) => Promise<{ items: T[] }>;
  getId: (item: T) => string;
  getSecondaryText?: (item: T) => string | undefined;
  getPrimaryText?: (item: T) => string;
  isOnCanvas: (id: string) => boolean;
  /** Adds the item, or focuses it when it is already on the canvas. */
  onAdd: (item: T) => void;
  onRemove: (id: string) => void;
  /** Extra controls under the search box (e.g. a kind filter). */
  toolbar?: React.ReactNode;
}

/**
 * Searchable, paginated list of platform entities whose items are added to the Overview canvas.
 * Pages load on demand while scrolling, and only the latest request may update the list.
 * `fetchPage` must keep its identity between renders: a new function reloads the list.
 */
export function CatalogList<T>({
  title, icon, itemsName, fetchPage, getId, getPrimaryText, getSecondaryText, isOnCanvas, onAdd, onRemove, toolbar,
}: CatalogListProps<T>) {
  const styles = useStyles2(getOverviewStyles);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [items, setItems] = useState<T[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string>();
  // Search and fetcher the first page was last loaded for: while they differ, the first page is loading
  const [loadedFor, setLoadedFor] = useState<{ search: string; fetchPage: CatalogListProps<T>['fetchPage'] }>();
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(search), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timeout);
  }, [search]);

  /** Fetches a page; resolves to nothing when a newer request superseded it. */
  const requestPage = useCallback(
    (pageToLoad: number): Promise<PageOutcome<T> | undefined> => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      return fetchPage({ page: pageToLoad, pageSize: PAGE_SIZE, search: debouncedSearch }, controller.signal)
        .then(
          (response): PageOutcome<T> => ({ page: pageToLoad, items: response.items ?? [] }),
          (err): PageOutcome<T> => ({ page: pageToLoad, error: describeApiError(err, `Could not load the ${itemsName}`) })
        )
        .then((outcome) => (controller.signal.aborted ? undefined : outcome));
    },
    [fetchPage, debouncedSearch, itemsName]
  );

  const applyOutcome = useCallback(
    (outcome: PageOutcome<T> | undefined) => {
      if (!outcome) {
        return;
      }
      if (outcome.items) {
        const newItems = outcome.items;
        setItems((previous) => (outcome.page === 1 ? newItems : [...previous, ...newItems]));
        setPage(outcome.page + 1);
        setHasMore(newItems.length === PAGE_SIZE);
      }
      setError(outcome.error);
      setLoadedFor({ search: debouncedSearch, fetchPage });
      setIsLoadingMore(false);
    },
    [debouncedSearch, fetchPage]
  );

  useEffect(() => {
    // A new search or a new fetcher (e.g. another filter) starts again from the first page
    requestPage(1).then(applyOutcome);
    return () => abortRef.current?.abort();
  }, [requestPage, applyOutcome]);

  const isLoading = isLoadingMore || loadedFor?.search !== debouncedSearch || loadedFor?.fetchPage !== fetchPage;

  const loadPage = (pageToLoad: number) => {
    setIsLoadingMore(true);
    setError(undefined);
    requestPage(pageToLoad).then(applyOutcome);
  };

  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    if (!isLoading && hasMore && scrollHeight - scrollTop <= clientHeight + 50) {
      loadPage(page);
    }
  };

  return (
    <div className={styles.listCard}>
      <h3 className={styles.cardTitle}>
        <Icon name={icon} /> {title}
      </h3>
      <Input
        placeholder={`Search ${itemsName}...`}
        value={search}
        prefix={<Icon name="search" />}
        onChange={(e) => setSearch(e.currentTarget.value)}
      />
      {toolbar && <div className={styles.listToolbar}>{toolbar}</div>}

      <div className={styles.scrollArea} onScroll={onScroll}>
        {items.map((item) => {
          const id = getId(item);
          const onCanvas = isOnCanvas(id);
          const secondary = getSecondaryText?.(item);
          return (
            <div
              key={id}
              className={`${styles.listItem} ${onCanvas ? styles.listItemOnCanvas : ''}`}
              onClick={() => onAdd(item)}
              title={onCanvas ? 'On the canvas: click to select it' : 'Add to the canvas'}
            >
              <div className={styles.listItemText}>
                <span className={styles.listItemPrimary}>{getPrimaryText?.(item) ?? id}</span>
                {secondary && <span className={styles.listItemSecondary}>{secondary}</span>}
              </div>
              {onCanvas ? (
                <IconButton
                  name="times"
                  size="sm"
                  tooltip="Remove from canvas"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove(id);
                  }}
                />
              ) : (
                <Icon name="plus" size="sm" />
              )}
            </div>
          );
        })}

        {isLoading && (
          <div className={styles.listStatus}>
            <Spinner inline /> Loading...
          </div>
        )}
        {error && (
          <div className={styles.listStatus}>
            <Icon name="exclamation-triangle" /> {error}
            <Button size="sm" variant="secondary" onClick={() => loadPage(items.length ? page : 1)}>
              Retry
            </Button>
          </div>
        )}
        {!isLoading && !error && items.length === 0 && <div className={styles.listStatus}>No results found.</div>}
        {!isLoading && !error && hasMore && items.length > 0 && (
          <Button size="sm" variant="secondary" fill="text" onClick={() => loadPage(page)}>
            Load more
          </Button>
        )}
      </div>
    </div>
  );
}
