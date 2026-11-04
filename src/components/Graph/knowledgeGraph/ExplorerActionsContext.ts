import React from 'react';

/** Acciones del explorador que usan los nodos para expandir, colapsar y ocultar. */
export const ExplorerActionsContext = React.createContext<{
  onExpand: (id: string, predicate?: string) => void;
  onCollapse: (id: string) => void;
  onHide: (id: string) => void;
  collapsible: Set<string>;   // nodos cuyo "−" ocultaría algo (hijos que no cuelgan de otro padre visible)
  getHiddenByPredicate: (id: string) => Array<{ predicate: string; count: number }>;
  hiddenPredicates: Set<string>;
}>({
  onExpand: () => {}, onCollapse: () => {}, onHide: () => {},
  collapsible: new Set(), getHiddenByPredicate: () => [], hiddenPredicates: new Set(),
});
