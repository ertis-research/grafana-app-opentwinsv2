export type FormData = {
  "@context": string;
  id: string;
  title: string;
  description: string;

  properties: Record<string, any>;
  actions: Record<string, any>;
  events: Record<string, any>;

  links: WoTLink[];

  "otv2:subscribedEvents": otv2Subscribed[];
  "otv2:rules": Record<string, otv2Rule>;
};

export type WoTProperty = {
  title: string;
  type: string;
  observable: boolean;
  description: string;
};

export type WoTAction = {
  title: string;
  input: string;
  output: string;
  safe: boolean;
  idempotent: boolean;
  synchronous: boolean;
};

export type WoTEvent = {
  title: string;
  subscription: string;
  data: string;
  dataResponse: string;
  cancellation: string;
};

export type WoTLink = {
  title: string;
  href: string;
  type?: string;
  rel?: string;
  anchor?: string;
  sizes?: string;
  hreflang?: string;
};

export type otv2Subscribed = {
 "otv2:event": string, 
 "otv2:type"?: string, 
 "otv2:source"?: string[],
 "otv2:autoEmitState"?: boolean
};

export type otv2Rule = {
  "otv2:if": string;
  "otv2:then": string;
};


export type TypeSelectProps = {
  value?: string;
  onChange: (val: string) => void;
};

