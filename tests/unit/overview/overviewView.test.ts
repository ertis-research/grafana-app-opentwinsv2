import { WoTThing } from 'types/wot.types';
import { EMPTY_CANVAS, EMPTY_DATA, OverviewCanvas, OverviewData, buildOverviewGraph } from 'pages/overview/overviewGraph';
import { TWIN_BOX, buildCanvasView, computeViewHighlight, copyId, sameEntityEdges } from 'pages/overview/overviewView';

const view = (canvas: Partial<OverviewCanvas>, data: Partial<OverviewData>) => {
  const fullCanvas = { ...EMPTY_CANVAS, ...canvas };
  const fullData = { ...EMPTY_DATA, ...data };
  return buildCanvasView(buildOverviewGraph(fullCanvas, fullData), fullCanvas, fullData);
};

const parentOf = (v: ReturnType<typeof view>, id: string) => v.nodes.find((n) => n.id === id)?.parentId;
const drawnEdges = (v: ReturnType<typeof view>) =>
  v.edges.filter((e) => e.data!.kind !== 'member').map((e) => `${e.data!.kind}:${e.source}->${e.target}`).sort();

describe('buildCanvasView', () => {
  it('draws a Thing shared by two twins once inside each twin box', () => {
    const v = view({ twins: ['urn:twin:a', 'urn:twin:b'] }, { twinMembers: { 'urn:twin:a': ['urn:pump'], 'urn:twin:b': ['urn:pump'] } });

    expect(v.occurrences.get('urn:pump')).toEqual([copyId('urn:twin:a', 'urn:pump'), copyId('urn:twin:b', 'urn:pump')]);
    expect(parentOf(v, copyId('urn:twin:a', 'urn:pump'))).toBe('urn:twin:a');
    expect(parentOf(v, copyId('urn:twin:b', 'urn:pump'))).toBe('urn:twin:b');
  });

  it('nests a twin box inside the twin it belongs to, parents first', () => {
    const v = view(
      { twins: ['urn:twin:child', 'urn:twin:parent'] },
      { twinMembers: { 'urn:twin:parent': ['urn:twin:child', 'urn:tank'], 'urn:twin:child': ['urn:pump'] } }
    );

    expect(parentOf(v, 'urn:twin:child')).toBe('urn:twin:parent');
    expect(parentOf(v, copyId('urn:twin:child', 'urn:pump'))).toBe('urn:twin:child');
    const order = v.nodes.map((n) => n.id);
    for (const node of v.nodes.filter((n) => n.parentId)) {
      expect(order.indexOf(node.parentId!)).toBeLessThan(order.indexOf(node.id));
    }
  });

  it('draws an embedded twin as a box although it was not added, collapsed until its members load', () => {
    const v = view(
      { twins: ['urn:twin:parent'] },
      { twinMembers: { 'urn:twin:parent': ['urn:twin:child'] }, knownTwinIds: { 'urn:twin:child': true } }
    );

    expect(v.nodes.find((n) => n.id === 'urn:twin:child')).toMatchObject({ type: TWIN_BOX, parentId: 'urn:twin:parent' });
    expect(v.rootIds.has('urn:twin:child')).toBe(false);
  });

  it('draws a twin that belongs to two twins outside both, with a reference in each pointing at its box', () => {
    const v = view(
      { twins: ['urn:twin:a', 'urn:twin:b'] },
      { twinMembers: { 'urn:twin:a': ['urn:twin:shared'], 'urn:twin:b': ['urn:twin:shared'] }, knownTwinIds: { 'urn:twin:shared': true } }
    );
    const references = [copyId('urn:twin:a', 'urn:twin:shared'), copyId('urn:twin:b', 'urn:twin:shared')];

    expect(v.nodes.find((n) => n.id === 'urn:twin:shared')).toMatchObject({ type: TWIN_BOX, parentId: undefined });
    for (const reference of references) {
      expect(v.nodes.find((n) => n.id === reference)!.data.isReference).toBe(true);
      expect(v.referencedBoxes.get(reference)).toBe('urn:twin:shared');
    }
    expect(drawnEdges(v)).toEqual(references.map((reference) => `reference:${reference}->urn:twin:shared`));
  });

  it('keeps twin boxes that contain each other at the top level instead of looping', () => {
    const v = view({ twins: ['urn:twin:a', 'urn:twin:b'] }, { twinMembers: { 'urn:twin:a': ['urn:twin:b'], 'urn:twin:b': ['urn:twin:a'] } });

    const parents = [parentOf(v, 'urn:twin:a'), parentOf(v, 'urn:twin:b')];
    expect(parents.filter((p) => p === undefined)).toHaveLength(1);
    expect(parents).toContain(parents[0] ? 'urn:twin:b' : 'urn:twin:a');
    // The twin left outside is still pointed at from the card inside the other one
    expect(drawnEdges(v).filter((e) => e.startsWith('reference:'))).toHaveLength(1);
  });

  it('joins the copies that share a box, and the twin graph relations inside their own box', () => {
    const pump: WoTThing = { id: 'urn:pump', title: 'Pump', links: [{ href: 'urn:valve', rel: 'feeds' }] };
    const v = view(
      { twins: ['urn:twin:a', 'urn:twin:b'] },
      {
        twinMembers: { 'urn:twin:a': ['urn:pump', 'urn:tank'], 'urn:twin:b': ['urn:pump', 'urn:valve'] },
        thingDescriptions: { 'urn:pump': pump },
        twinGraphs: { 'urn:twin:a': { nodes: {}, relations: [{ source: 'urn:pump', target: 'urn:tank', label: 'fills' }] } },
      }
    );

    expect(drawnEdges(v)).toEqual([
      `link:${copyId('urn:twin:b', 'urn:pump')}->${copyId('urn:twin:b', 'urn:valve')}`,
      `relation:${copyId('urn:twin:a', 'urn:pump')}->${copyId('urn:twin:a', 'urn:tank')}`,
    ]);
  });

  it('keeps the added entities as roots, wherever they are drawn', () => {
    const v = view(
      { twins: ['urn:twin:a'], things: ['urn:pump', 'urn:alone'], ontologies: ['plant'] },
      { twinMembers: { 'urn:twin:a': ['urn:pump', 'urn:tank'] } }
    );

    expect([...v.rootIds].sort()).toEqual([copyId('urn:twin:a', 'urn:pump'), 'ontology::plant', 'urn:alone', 'urn:twin:a'].sort());
  });
});

describe('view highlight', () => {
  const v = view(
    { twins: ['urn:twin:a', 'urn:twin:b'] },
    { twinMembers: { 'urn:twin:a': ['urn:pump', 'urn:tank'], 'urn:twin:b': ['urn:pump'] } }
  );
  const pumpInA = copyId('urn:twin:a', 'urn:pump');
  const pumpInB = copyId('urn:twin:b', 'urn:pump');

  it('lights up every copy of a hovered Thing, and their boxes only when it is selected', () => {
    expect([...computeViewHighlight(pumpInA, v.nodes, v.edges)!].sort()).toEqual([pumpInA, pumpInB].sort());
    expect([...computeViewHighlight(pumpInA, v.nodes, v.edges, { selected: true })!].sort()).toEqual(
      [pumpInA, pumpInB, 'urn:twin:a', 'urn:twin:b'].sort()
    );
  });

  it('lights up the contents of a box', () => {
    expect([...computeViewHighlight('urn:twin:a', v.nodes, v.edges)!].sort()).toEqual(
      [pumpInA, copyId('urn:twin:a', 'urn:tank'), 'urn:twin:a'].sort()
    );
  });

  it('joins a copy to the other copies of its Thing', () => {
    expect(sameEntityEdges(pumpInA, v.nodes, '#000').map((e) => [e.source, e.target])).toEqual([[pumpInA, pumpInB]]);
  });
});
