/** WoT link of a Thing (e.g. to another Thing). The Things service identifies it by `rel` + `href`. */
export interface WoTLink {
  href: string;
  rel?: string;
  /** Media type of the target, e.g. `application/td+json` for another Thing. */
  type?: string;
}

/** OpenTwins extension: an event the Thing reacts to. The Things service identifies it by `otv2:event`. */
export interface SubscribedEvent {
  'otv2:event': string;
  /** Media type of the event payload (`application/json` when omitted). */
  'otv2:type'?: string;
  /** Things allowed to emit the event. Without sources, any Thing emitting it is listened to. */
  'otv2:source'?: string[];
  /** Fast path: the state of the Thing is emitted along with every received event. */
  'otv2:autoEmitState'?: boolean;
}

export interface WoTThing {
  id: string;
  title: string;
  description?: string;
  image?: string;
  tags?: string[];
  '@context'?: string | string[];
  '@type'?: string | string[];
  properties?: Record<string, any>;
  links?: WoTLink[];
  'otv2:subscribedEvents'?: SubscribedEvent[];
  // Allow any extra custom properties like otv2:rules
  [key: string]: any;
}

export const dummyThing: WoTThing = {
  id: 'urn:sth',
  title: 'dummy'
}
