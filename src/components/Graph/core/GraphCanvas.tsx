import React from 'react';
import ReactFlow, { Background, Controls, ReactFlowProps } from 'reactflow';
import { useStyles2, useTheme2 } from '@grafana/ui';
//@ts-ignore
import 'reactflow/dist/style.css';

import { edgeTypes } from './edges/edgeTypes';
import { getGraphCanvasStyles } from './graphCanvas.styles';

export interface GraphCanvasProps extends Omit<ReactFlowProps, 'edgeTypes'> {
  /** Extra buttons (React Flow `ControlButton`s) added after the zoom controls, at the top-left. */
  controls?: React.ReactNode;
  /** Summary shown at the bottom-left, e.g. "5 nodes · 4 edges". Nothing is shown when it is omitted. */
  stats?: React.ReactNode;
}

/**
 * React Flow canvas shared by every graph of the plugin, so they all look and behave the same:
 * themed dotted background, controls at the top-left, floating edges, zoom range and an optional
 * node/edge counter. Each graph only passes its nodes, edges, handlers and extra controls.
 *
 * The parent must be `position: relative` for the counter to sit inside the canvas.
 */
export const GraphCanvas = ({ controls, stats, children, ...flowProps }: GraphCanvasProps) => {
  const theme = useTheme2();
  const styles = useStyles2(getGraphCanvasStyles);

  return (
    <>
      <ReactFlow edgeTypes={edgeTypes} minZoom={0.1} maxZoom={1.5} fitView {...flowProps}>
        <Background color={theme.colors.border.medium} gap={16} />
        <Controls position="top-left">{controls}</Controls>
        {children}
      </ReactFlow>
      {stats && (
        <div className={styles.stats}>
          <span className={styles.statsText}>{stats}</span>
        </div>
      )}
    </>
  );
};
