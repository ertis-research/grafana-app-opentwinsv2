import { addLinkToThing, dropLinksTo, getPendingThingLinkUpdates, removeLinkFromThing, retargetLinks } from 'pages/twins/form/thingLinks';
import { ExistingThingNodeData, NewThingNodeData, TwinFlowNode, TwinNodeKind } from 'pages/twins/form/twinForm.types';

const existingThing = (overrides: Partial<ExistingThingNodeData> = {}): ExistingThingNodeData => ({
  kind: TwinNodeKind.EXISTING_THING,
  entityId: 'urn:dev:pump-1',
  label: 'Pump 1',
  properties: {},
  actions: {},
  events: {},
  links: [],
  pendingLinks: [],
  ...overrides,
});

const newThing = (overrides: Partial<NewThingNodeData> = {}): NewThingNodeData => ({
  kind: TwinNodeKind.NEW_THING,
  entityId: 'urn:dev:tank-1',
  label: 'Tank 1',
  description: '',
  properties: [],
  actions: [],
  events: [],
  links: [],
  ...overrides,
});

const node = (id: string, data: TwinFlowNode['data']): TwinFlowNode => ({ id, position: { x: 0, y: 0 }, data });

describe('thing links', () => {
  it('adds links to new Things directly and to registered Things as pending', () => {
    const link = { href: 'urn:dev:tank-1', rel: 'feeds' };

    expect(addLinkToThing(newThing({ entityId: 'urn:dev:x' }), link)).toMatchObject({ links: [link] });
    expect(addLinkToThing(existingThing(), link)).toMatchObject({ links: [], pendingLinks: [link] });
  });

  it('does not duplicate a link a registered Thing already has', () => {
    const stored = existingThing({ links: [{ href: 'urn:dev:tank-1', rel: 'feeds' }] });

    expect(addLinkToThing(stored, { href: 'urn:dev:tank-1', rel: 'feeds' })).toBe(stored);
  });

  it('never removes links stored in a registered Thing', () => {
    const link = { href: 'urn:dev:tank-1', rel: 'feeds' };
    const data = existingThing({ links: [link], pendingLinks: [link] });

    expect(removeLinkFromThing(data, link)).toMatchObject({ links: [link], pendingLinks: [] });
  });

  it('follows ID changes and drops links to removed nodes', () => {
    const data = newThing({ links: [{ href: 'urn:old', rel: 'feeds' }] });

    expect(retargetLinks(data, 'urn:old', 'urn:new')).toMatchObject({ links: [{ href: 'urn:new', rel: 'feeds' }] });
    expect(dropLinksTo(data, 'urn:old')).toMatchObject({ links: [] });
    expect(retargetLinks(data, 'urn:other', 'urn:new')).toBe(data);
  });

  it('lists the registered Things to update, without links they already have', () => {
    const updates = getPendingThingLinkUpdates([
      node(
        'a',
        existingThing({
          links: [{ href: 'urn:dev:tank-1', rel: 'feeds' }],
          pendingLinks: [
            { href: 'urn:dev:tank-1', rel: 'feeds' },
            { href: 'urn:dev:tank-2', rel: 'feeds' },
          ],
        })
      ),
      node('b', existingThing({ entityId: 'urn:dev:pump-2' })),
      node('c', newThing({ links: [{ href: 'urn:dev:pump-1', rel: 'feeds' }] })),
    ]);

    expect(updates).toEqual([{ thingId: 'urn:dev:pump-1', label: 'Pump 1', links: [{ href: 'urn:dev:tank-2', rel: 'feeds' }] }]);
  });
});
