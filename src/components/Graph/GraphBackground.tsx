import React from 'react';
import { Background } from 'reactflow';
import { useTheme2 } from '@grafana/ui';

/** Dotted canvas background shared by every graph, with a dot color that follows the Grafana theme. */
export const GraphBackground = () => {
  const theme = useTheme2();
  return <Background color={theme.colors.border.medium} gap={16} />;
};
