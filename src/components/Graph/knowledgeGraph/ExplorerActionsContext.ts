import React from 'react';
import { Bend } from '../core/edges/edgeGeometry';

export const GraphActionsContext = React.createContext<{
  onExpand: (id: string, predicate?: string) => void;
  onCollapse: (id: string) => void;
  onHide: (id: string) => void;
  onEdgeBend: (id: string, bend: Bend | null) => void;
  collapsible: Set<string>;   // nodos cuyo "−" ocultaría algo (hijos que no cuelgan de otro padre visible)
  getHiddenByPredicate: (id: string) => Array<{ predicate: string; count: number }>;
  hiddenPredicates: Set<string>;
}>({
  onExpand: () => {}, onCollapse: () => {}, onHide: () => {}, onEdgeBend: () => {},
  collapsible: new Set(), getHiddenByPredicate: () => [], hiddenPredicates: new Set(),
});
