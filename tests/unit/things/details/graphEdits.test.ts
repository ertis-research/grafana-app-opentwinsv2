import { WoTThing } from 'types/wot.types';
import { applyGraphEdits, GraphEdit, pendingSubscriptionKeys, withGraphEdit } from 'pages/things/details/tabs/overview/graphEdits';

const thing = (subscriptions: WoTThing['otv2:subscribedEvents'] = []): WoTThing =>
  ({ id: 'urn:meter', title: 'Meter', 'otv2:subscribedEvents': subscriptions }) as WoTThing;

const subscriptionsOf = (t: WoTThing) => t['otv2:subscribedEvents'];

describe('applyGraphEdits', () => {
  it('creates a subscription to the event of a source', () => {
    const result = applyGraphEdits(thing(), [{ kind: 'subscribe', event: 'power.changed', source: 'urn:pump' }]);
    expect(subscriptionsOf(result)).toEqual([{ 'otv2:event': 'power.changed', 'otv2:source': ['urn:pump'] }]);
  });

  it('adds the source to an existing subscription, keeping its other settings', () => {
    const existing = thing([{ 'otv2:event': 'power.changed', 'otv2:source': ['urn:a'], 'otv2:autoEmitState': true }]);
    const result = applyGraphEdits(existing, [{ kind: 'subscribe', event: 'power.changed', source: 'urn:b' }]);
    expect(subscriptionsOf(result)).toEqual([{ 'otv2:event': 'power.changed', 'otv2:source': ['urn:a', 'urn:b'], 'otv2:autoEmitState': true }]);
  });

  it('leaves a global subscription as it is, since it already listens to every emitter', () => {
    const global = thing([{ 'otv2:event': 'power.changed' }]);
    expect(subscriptionsOf(applyGraphEdits(global, [{ kind: 'subscribe', event: 'power.changed', source: 'urn:a' }]))).toEqual([{ 'otv2:event': 'power.changed' }]);
  });

  it('removes one source, and the whole subscription with the last one instead of making it global', () => {
    const existing = thing([{ 'otv2:event': 'power.changed', 'otv2:source': ['urn:a', 'urn:b'] }]);
    const oneLeft = applyGraphEdits(existing, [{ kind: 'unsubscribe', event: 'power.changed', source: 'urn:a' }]);
    expect(subscriptionsOf(oneLeft)).toEqual([{ 'otv2:event': 'power.changed', 'otv2:source': ['urn:b'] }]);
    expect(subscriptionsOf(applyGraphEdits(oneLeft, [{ kind: 'unsubscribe', event: 'power.changed', source: 'urn:b' }]))).toEqual([]);
  });

  it('removes a global subscription entirely', () => {
    const global = thing([{ 'otv2:event': 'power.changed' }]);
    expect(subscriptionsOf(applyGraphEdits(global, [{ kind: 'unsubscribe', event: 'power.changed' }]))).toEqual([]);
  });

  it('saves a subscription from the form, replacing the one to the same event', () => {
    const existing = thing([{ 'otv2:event': 'power.changed', 'otv2:source': ['urn:a'] }, { 'otv2:event': 'other' }]);
    const subscription = { 'otv2:event': 'power.changed', 'otv2:source': ['urn:b'], 'otv2:autoEmitState': true };
    expect(subscriptionsOf(applyGraphEdits(existing, [{ kind: 'saveSubscription', subscription }]))).toEqual([{ 'otv2:event': 'other' }, subscription]);
  });

  it('switches auto-emit state on and off', () => {
    const existing = thing([{ 'otv2:event': 'power.changed', 'otv2:source': ['urn:a'] }]);
    const on = applyGraphEdits(existing, [{ kind: 'setAutoEmitState', event: 'power.changed', autoEmitState: true }]);
    expect(subscriptionsOf(on)).toEqual([{ 'otv2:event': 'power.changed', 'otv2:source': ['urn:a'], 'otv2:autoEmitState': true }]);
  });

  it('adds rules', () => {
    const rule = { 'otv2:if': { '==': [{ var: 'eventName' }, 'power.changed'] } };
    expect(applyGraphEdits(thing(), [{ kind: 'addRule', name: 'copyPower', rule }])['otv2:rules']).toEqual({ copyPower: rule });
  });
});

describe('withGraphEdit', () => {
  const pending: GraphEdit = { kind: 'subscribe', event: 'power.changed', source: 'urn:pump' };

  it('drops a pending subscription when it is unsubscribed in the same draft', () => {
    expect(withGraphEdit([pending], { kind: 'unsubscribe', event: 'power.changed', source: 'urn:pump' })).toEqual([]);
  });

  it('keeps unsubscribing from saved subscriptions as an operation', () => {
    const edit: GraphEdit = { kind: 'unsubscribe', event: 'other', source: 'urn:pump' };
    expect(withGraphEdit([pending], edit)).toEqual([pending, edit]);
  });

  it('keeps only the last auto-emit change of a subscription', () => {
    const edits = withGraphEdit([{ kind: 'setAutoEmitState', event: 'power.changed', autoEmitState: true }], {
      kind: 'setAutoEmitState',
      event: 'power.changed',
      autoEmitState: false,
    });
    expect(edits).toEqual([{ kind: 'setAutoEmitState', event: 'power.changed', autoEmitState: false }]);
  });

  it('lists the pending subscriptions, also those created with the form', () => {
    const fromForm: GraphEdit = { kind: 'saveSubscription', subscription: { 'otv2:event': 'alarm', 'otv2:source': ['urn:a', 'urn:b'] } };
    expect([...pendingSubscriptionKeys([pending, fromForm])]).toEqual(['power.changed|urn:pump', 'alarm|urn:a', 'alarm|urn:b']);
  });
});
