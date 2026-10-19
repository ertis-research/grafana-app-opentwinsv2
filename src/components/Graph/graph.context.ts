import React from 'react';

export const GraphActionsContext = React.createContext<{
  onExpand: (id: string) => void;
  onCollapse: (id: string) => void;
  onHide: (id: string) => void;
}>({ onExpand: () => {}, onCollapse: () => {}, onHide: () => {} });
