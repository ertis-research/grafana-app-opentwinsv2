import { SubscribedEvent, WoTThing } from 'types/wot.types';
import { ThingRule } from '../rules/ruleModel';

/**
 * A change made in the Thing graph and not saved yet. The draft is kept as operations, not as a copy
 * of the Thing Description, so it is replayed on the latest description and does not overwrite what
 * other tabs saved meanwhile.
 */
export type GraphEdit =
  | { kind: 'subscribe'; event: string; source: string }
  /** Without `source` the whole subscription goes, e.g. a global one (listening to any emitter). */
  | { kind: 'unsubscribe'; event: string; source?: string }
  /** A whole subscription from the form: it replaces the one to the same event, like the service does. */
  | { kind: 'saveSubscription'; subscription: SubscribedEvent }
  | { kind: 'setAutoEmitState'; event: string; autoEmitState: boolean }
  | { kind: 'addRule'; name: string; rule: ThingRule };

const subscribe = (subscriptions: SubscribedEvent[], event: string, source: string): SubscribedEvent[] => {
  const existing = subscriptions.find((s) => s['otv2:event'] === event);
  if (!existing) {
    return [...subscriptions, { 'otv2:event': event, 'otv2:source': [source] }];
  }
  const sources = existing['otv2:source'] ?? [];
  // A global subscription already listens to every emitter
  if (sources.length === 0 || sources.includes(source)) {
    return subscriptions;
  }
  return subscriptions.map((s) => (s === existing ? { ...s, 'otv2:source': [...sources, source] } : s));
};

const unsubscribe = (subscriptions: SubscribedEvent[], event: string, source?: string): SubscribedEvent[] =>
  subscriptions.flatMap((s) => {
    if (s['otv2:event'] !== event) {
      return [s];
    }
    const remaining = source === undefined ? [] : (s['otv2:source'] ?? []).filter((id) => id !== source);
    // An empty source list means "any emitter": dropping the last source removes the subscription instead
    return remaining.length > 0 ? [{ ...s, 'otv2:source': remaining }] : [];
  });

/** The Thing Description with the draft applied, in order. */
export function applyGraphEdits(thing: WoTThing, edits: GraphEdit[]): WoTThing {
  return edits.reduce<WoTThing>((current, edit) => {
    const subscriptions = current['otv2:subscribedEvents'] ?? [];
    switch (edit.kind) {
      case 'subscribe':
        return { ...current, 'otv2:subscribedEvents': subscribe(subscriptions, edit.event, edit.source) };
      case 'unsubscribe':
        return { ...current, 'otv2:subscribedEvents': unsubscribe(subscriptions, edit.event, edit.source) };
      case 'saveSubscription': {
        const event = edit.subscription['otv2:event'];
        return { ...current, 'otv2:subscribedEvents': [...subscriptions.filter((s) => s['otv2:event'] !== event), edit.subscription] };
      }
      case 'setAutoEmitState':
        return {
          ...current,
          'otv2:subscribedEvents': subscriptions.map((s) => (s['otv2:event'] === edit.event ? { ...s, 'otv2:autoEmitState': edit.autoEmitState } : s)),
        };
      case 'addRule':
        return { ...current, 'otv2:rules': { ...(current['otv2:rules'] ?? {}), [edit.name]: edit.rule } };
    }
  }, thing);
}

/**
 * The draft after `edit`. Unsubscribing from something subscribed in this same draft drops that
 * pending subscription instead of piling up two operations that cancel each other.
 */
export function withGraphEdit(edits: GraphEdit[], edit: GraphEdit): GraphEdit[] {
  // Toggling the same subscription again only keeps the last value
  if (edit.kind === 'setAutoEmitState') {
    return [...edits.filter((e) => !(e.kind === 'setAutoEmitState' && e.event === edit.event)), edit];
  }
  if (edit.kind === 'unsubscribe' && edit.source !== undefined) {
    const pendingIndex = edits.findIndex((e) => e.kind === 'subscribe' && e.event === edit.event && e.source === edit.source);
    if (pendingIndex >= 0) {
      return edits.filter((_, i) => i !== pendingIndex);
    }
  }
  return [...edits, edit];
}

/** Key of a subscription to `event` from `source`, as used to mark unsaved subscriptions in the graph. */
export const subscriptionKey = (event: string, source: string) => `${event}|${source}`;

/** Subscriptions added by the draft and not saved yet. */
export const pendingSubscriptionKeys = (edits: GraphEdit[]): Set<string> =>
  new Set(
    edits.flatMap((e) => {
      if (e.kind === 'subscribe') {
        return [subscriptionKey(e.event, e.source)];
      }
      if (e.kind === 'saveSubscription') {
        return (e.subscription['otv2:source'] ?? []).map((source) => subscriptionKey(e.subscription['otv2:event'], source));
      }
      return [];
    })
  );
