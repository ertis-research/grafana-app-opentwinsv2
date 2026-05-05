export interface WoTThing {
  id: string;
  title: string;
  description?: string;
  image?: string;
  tags?: string[];
  '@context'?: string | string[];
  '@type'?: string | string[];
  properties?: Record<string, any>;
  links?: any[];
  // Allow any extra custom properties like otv2:rules
  [key: string]: any; 
}

export type SceneMode = 'list' | 'create' | 'edit' | 'view';