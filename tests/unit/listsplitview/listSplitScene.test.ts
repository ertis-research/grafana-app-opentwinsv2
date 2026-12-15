import '../sparql/stubIntersectionObserver';
import { ListSplitScene, PaginatedList } from 'pages/listsplitview/ListSplitScene';

jest.mock('@grafana/runtime', () => ({
  getAppEvents: jest.fn(() => ({ publish: jest.fn() })),
  config: {},
  locationService: {},
}));
jest.mock('pages/listsplitview/ListSplitRenderer', () => ({ ListSplitRenderer: () => null }));

interface Deferred {
  resolve: (list: PaginatedList) => void;
}

function pageOf(ids: string[]): PaginatedList {
  return {
    items: ids.map((id) => ({ id })),
    totalCount: ids.length,
    currentPage: 1,
    pageSize: 20,
    totalPages: 1,
    hasNext: false,
  };
}

describe('ListSplitScene.fetch', () => {
  it('runs a reset while an earlier request is pending and ignores the stale response', async () => {
    const scene = new ListSplitScene('twin');
    const pending: Deferred[] = [];
    scene.fetchItems = jest.fn(
      () => new Promise<PaginatedList>((resolve) => pending.push({ resolve }))
    );

    const first = scene.fetch(true);
    const second = scene.fetch(true);
    expect(scene.fetchItems).toHaveBeenCalledTimes(2);

    // The newer request answers first, then the stale one arrives late
    pending[1].resolve(pageOf(['new']));
    await second;
    pending[0].resolve(pageOf(['stale']));
    await first;

    expect(scene.state.list.map((item) => item.id)).toEqual(['new']);
    expect(scene.state.loadingList).toBe(false);
  });

  it('still skips "load more" while a request is pending', () => {
    const scene = new ListSplitScene('twin');
    scene.fetchItems = jest.fn(() => new Promise<PaginatedList>(() => undefined));

    scene.fetch(true);
    scene.fetch(false);

    expect(scene.fetchItems).toHaveBeenCalledTimes(1);
  });
});
