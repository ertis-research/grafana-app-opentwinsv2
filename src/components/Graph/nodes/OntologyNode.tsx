import { css } from "@emotion/css";
import { GrafanaTheme2 } from "@grafana/data";
import { useStyles2 } from "@grafana/ui";
import React from "react";
import { Handle, NodeProps, Position } from "reactflow";

export const OntologyNode: React.FC<NodeProps<any>> = ({ data, selected }: { data: any; selected: boolean }) => {
  const styles = useStyles2(getNodeStyles);
  return (
    <div className={`${styles.nodeWrapper} ${selected ? styles.nodeSelected : ''} ${data.dimmed ? styles.nodeDimmed : ''}`}
      style={{ borderColor: selected ? '#fff' : (data.color || '#999'), boxShadow: selected ? `0 0 15px ${data.color}88` : undefined }}
    >
      <Handle type="target" position={Position.Top} className={styles.handle} />
      <div className={styles.nodeLabel}>{data.label}</div>
      {data.types && data.types.length > 0 && (
        <div className={styles.nodeTypes} style={{ color: data.color }}>
          &laquo; {data.types.join(', ')} &raquo;
        </div>
      )}
      {!data.expanded && data.hasChildren && (
        <div className={styles.expandButton} style={{ background: data.color }}>+</div>
      )}
      <Handle type="source" position={Position.Bottom} className={styles.handle} />
    </div>
  );
};

function getNodeStyles(theme: GrafanaTheme2) {
  return {
    nodeWrapper: css`
      background: ${theme.colors.background.primary}; border: 2px solid ${theme.colors.border.strong};
      border-radius: ${theme.shape.radius.default}; padding: 8px 12px; color: ${theme.colors.text.primary};
      font-family: monospace; min-width: 150px; max-width: 220px; position: relative;
      box-shadow: ${theme.shadows.z2}; transition: all 0.3s ease; opacity: 1;
    `,
    nodeSelected: css` background: ${theme.colors.primary.transparent}; border-color: ${theme.colors.primary.main}; `,
    nodeDimmed: css` opacity: 0.4; `,
    handle: css` background: ${theme.colors.border.strong} !important; width: 8px !important; height: 8px !important; `,
    nodeLabel: css` text-align: center; font-weight: bold; font-size: 13px; word-break: break-word; `,
    nodeTypes: css` text-align: center; font-size: 10px; margin: 2px 0 0 0; color: ${theme.colors.text.secondary}; font-weight: 600; `,
    expandButton: css`
      position: absolute; right: -8px; bottom: -8px; background: ${theme.colors.background.secondary};
      color: ${theme.colors.text.primary}; border: 1px solid ${theme.colors.border.weak}; border-radius: 50%;
      width: 18px; height: 18px; display: flex; align-items: center; justify-content: center;
      font-weight: bold; font-size: 12px; cursor: pointer; box-shadow: ${theme.shadows.z1};
      &:hover { background: ${theme.colors.action.hover}; color: ${theme.colors.primary.main}; border-color: ${theme.colors.primary.main}; }
    `,
  };
}
