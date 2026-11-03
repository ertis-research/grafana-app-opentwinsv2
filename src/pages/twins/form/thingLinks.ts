import { TwinFlowNode, TwinNodeData, TwinNodeKind, WoTLink } from './twinForm.types';

/** Links added in the form to a registered Thing, to be posted when the twin is created. */
export interface PendingThingLinkUpdate {
  thingId: string;
  label: string;
  links: WoTLink[];
}

const sameLink = (a: WoTLink, b: WoTLink) => a.href.trim() === b.href.trim() && (a.rel ?? '').trim() === (b.rel ?? '').trim();

/** Whether a node can hold WoT links: only Things (registered or new) have a Thing Description. */
export const canHoldLinks = (data: TwinNodeData): boolean =>
  data.kind === TwinNodeKind.EXISTING_THING || data.kind === TwinNodeKind.NEW_THING;

/** Adds a link to a Thing (as pending for registered Things); no-op when it already has it. */
export function addLinkToThing(data: TwinNodeData, link: WoTLink): TwinNodeData {
  if (data.kind === TwinNodeKind.NEW_THING) {
    return data.links.some((l) => sameLink(l, link)) ? data : { ...data, links: [...data.links, { href: link.href, rel: link.rel ?? '' }] };
  }
  if (data.kind === TwinNodeKind.EXISTING_THING) {
    const known = [...data.links, ...data.pendingLinks];
    return known.some((l) => sameLink(l, link)) ? data : { ...data, pendingLinks: [...data.pendingLinks, link] };
  }
  return data;
}

/** Removes a link added in the form. Links already stored in a registered Thing are never removed. */
export function removeLinkFromThing(data: TwinNodeData, link: WoTLink): TwinNodeData {
  if (data.kind === TwinNodeKind.NEW_THING) {
    return { ...data, links: data.links.filter((l) => !sameLink(l, link)) };
  }
  if (data.kind === TwinNodeKind.EXISTING_THING) {
    return { ...data, pendingLinks: data.pendingLinks.filter((l) => !sameLink(l, link)) };
  }
  return data;
}

/**
 * Links store the target `@id`, so when a node changes its ID the links added in the form follow it
 * instead of silently pointing to an ID that no longer exists.
 */
export function retargetLinks(data: TwinNodeData, previousId: string, nextId: string): TwinNodeData {
  const retarget = <T extends WoTLink>(links: T[]): T[] =>
    links.some((l) => l.href.trim() === previousId) ? links.map((l) => (l.href.trim() === previousId ? { ...l, href: nextId } : l)) : links;
  if (data.kind === TwinNodeKind.NEW_THING) {
    const links = retarget(data.links);
    return links === data.links ? data : { ...data, links };
  }
  if (data.kind === TwinNodeKind.EXISTING_THING) {
    const pendingLinks = retarget(data.pendingLinks);
    return pendingLinks === data.pendingLinks ? data : { ...data, pendingLinks };
  }
  return data;
}

/** Drops the links added in the form that point to a node removed from the twin. */
export function dropLinksTo(data: TwinNodeData, removedId: string): TwinNodeData {
  if (!removedId) {
    return data;
  }
  if (data.kind === TwinNodeKind.NEW_THING && data.links.some((l) => l.href.trim() === removedId)) {
    return { ...data, links: data.links.filter((l) => l.href.trim() !== removedId) };
  }
  if (data.kind === TwinNodeKind.EXISTING_THING && data.pendingLinks.some((l) => l.href.trim() === removedId)) {
    return { ...data, pendingLinks: data.pendingLinks.filter((l) => l.href.trim() !== removedId) };
  }
  return data;
}

/**
 * Registered Things that will be modified when the twin is created. Links they already have are
 * filtered out, because the Things service rejects duplicated `href` + `rel` pairs.
 */
export function getPendingThingLinkUpdates(nodes: TwinFlowNode[]): PendingThingLinkUpdate[] {
  return nodes.flatMap((node) => {
    const data = node.data;
    if (data.kind !== TwinNodeKind.EXISTING_THING) {
      return [];
    }
    const links: WoTLink[] = [];
    for (const link of data.pendingLinks) {
      if (link.href.trim() && ![...data.links, ...links].some((l) => sameLink(l, link))) {
        links.push({ href: link.href.trim(), ...(link.rel?.trim() ? { rel: link.rel.trim() } : {}) });
      }
    }
    return links.length > 0 ? [{ thingId: data.entityId, label: data.label || data.entityId, links }] : [];
  });
}
