import React from 'react';
import { Bend } from './edges/edgeGeometry';

/**
 * Lets a FloatingEdge report a manual bend (or `null` to restore the automatic shape) to whoever
 * owns the edges. Every graph that renders FloatingEdges and keeps bends provides it.
 */
export const EdgeBendContext = React.createContext<(edgeId: string, bend: Bend | null) => void>(() => {});
