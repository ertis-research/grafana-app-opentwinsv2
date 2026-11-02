import React from 'react';
import { Bend } from './edges/edgeGeometry';

export const GraphActionsContext = React.createContext<{
  onExpand: (id: string) => void;
  onCollapse: (id: string) => void;
  onHide: (id: string) => void;
  onEdgeBend: (id: string, bend: Bend | null) => void;
  collapsible: Set<string>;   // nodos cuyo "−" ocultaría algo (hijos que no cuelgan de otro padre visible)
}>({ onExpand: () => {}, onCollapse: () => {}, onHide: () => {}, onEdgeBend: () => {}, collapsible: new Set() });
