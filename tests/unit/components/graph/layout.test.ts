import { Node } from 'reactflow';
import { applyElkCompoundLayout } from 'components/Graph/core/layout';

const node = (id: string, parentId?: string): Node => ({ id, parentId, position: { x: 0, y: 0 }, data: {} });
const SIZE = { width: 200, height: 80 };
const options = { sizeOf: () => SIZE, padding: { top: 70, side: 20 }, minGroupSize: { width: 260, height: 64 } };

type Box = { x: number; y: number; width: number; height: number };
const overlap = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('applyElkCompoundLayout', () => {
  const nodes = [
    node('twinA'),
    ...Array.from({ length: 8 }, (_, i) => node(`a${i}`, 'twinA')),
    node('twinB', 'twinA'),
    node('b0', 'twinB'),
    node('alone'),
  ];

  it('keeps every node inside its group, below the header, and siblings apart', async () => {
    const { positions, groupSizes } = await applyElkCompoundLayout(nodes, [], options);
    const box = (id: string): Box => ({ ...positions.get(id)!, ...(groupSizes.get(id) ?? SIZE) });

    for (const parent of ['twinA', 'twinB']) {
      const children = nodes.filter((n) => n.parentId === parent).map((n) => n.id);
      const size = groupSizes.get(parent)!;
      for (const child of children) {
        const b = box(child);
        expect(b.y).toBeGreaterThanOrEqual(options.padding.top);
        expect(b.x + b.width).toBeLessThanOrEqual(size.width);
        expect(b.y + b.height).toBeLessThanOrEqual(size.height);
      }
      for (const a of children) {
        for (const b of children.filter((id) => id !== a)) {
          expect(overlap(box(a), box(b))).toBe(false);
        }
      }
    }
    expect(overlap(box('twinA'), box('alone'))).toBe(false);
  });

  it('keeps the size requested for a group, and grows the group that holds it', async () => {
    const requested = { width: 1500, height: 900 };
    const { groupSizes } = await applyElkCompoundLayout(nodes, [], {
      ...options,
      groupMinSizeOf: (n) => (n.id === 'twinB' ? requested : undefined),
    });

    expect(groupSizes.get('twinB')).toEqual(requested);
    expect(groupSizes.get('twinA')!.width).toBeGreaterThan(requested.width);
    expect(groupSizes.get('twinA')!.height).toBeGreaterThan(requested.height);
  });

  it('places a fixed group as a whole and leaves its children where they are', async () => {
    const fixedSize = { width: 900, height: 500 };
    const { positions, groupSizes } = await applyElkCompoundLayout(nodes, [], {
      ...options,
      sizeOf: (n) => (n.id === 'twinB' ? fixedSize : SIZE),
      isFixedGroup: (n) => n.id === 'twinB',
    });

    expect(positions.has('b0')).toBe(false);
    expect(groupSizes.has('twinB')).toBe(false);
    expect(groupSizes.get('twinA')!.width).toBeGreaterThan(fixedSize.width);
  });

  it('packs unrelated members in rows instead of a single line', async () => {
    const { groupSizes } = await applyElkCompoundLayout(nodes, [], options);
    const { width, height } = groupSizes.get('twinA')!;

    // Nine members in one row would make the box about ten times wider than tall
    expect(width / height).toBeLessThan(4);
  });
});
