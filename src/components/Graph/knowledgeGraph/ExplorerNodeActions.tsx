import { ClickOutsideWrapper, Menu, useStyles2 } from "@grafana/ui";
import React, { useContext, useState } from "react";
import { getNodeCardStyles } from "../core/nodeCard.styles";
import { ExplorerActionsContext } from "./ExplorerActionsContext";

/**
 * "−" (hide children) and "+N" (show hidden children) buttons of an explorable node, at its
 * bottom-right corner. With several relations hidden, "+N" lets the user pick which one to show.
 * The actions come from the `ExplorerActionsContext` of the graph the node is in.
 */
export const ExplorerNodeActions = ({ id, hiddenChildren }: { id: string; hiddenChildren: number }) => {
  const styles = useStyles2(getNodeCardStyles);
  const { onExpand, onCollapse, collapsible, getHiddenByPredicate, hiddenPredicates } = useContext(ExplorerActionsContext);
  const canCollapse = collapsible.has(id);
  const [expandMenu, setExpandMenu] = useState<Array<{ predicate: string; count: number }> | null>(null);

  // Con un solo predicado se expande directamente; con varios se elige en un menú
  const onExpandClick = () => {
    const groups = getHiddenByPredicate(id);
    if (groups.length <= 1) { onExpand(id); } else { setExpandMenu(groups); }
  };
  const expandWith = (predicate?: string) => {
    setExpandMenu(null);
    onExpand(id, predicate);
  };

  if (hiddenChildren === 0 && !canCollapse) {
    return null;
  }
  return (
    <div className={`nodrag nopan ${styles.nodeActions}`}>
      {canCollapse && (
        <button
          className={styles.actionButton}
          title="Hide children"
          onClick={(e) => { e.stopPropagation(); onCollapse(id); }}
        >
          −
        </button>
      )}
      {hiddenChildren > 0 && (
        <button
          className={styles.actionButton}
          title={`Show children (${hiddenChildren} hidden)`}
          onClick={(e) => { e.stopPropagation(); onExpandClick(); }}
        >
          + {hiddenChildren}
        </button>
      )}
      {expandMenu && (
        <ClickOutsideWrapper onClick={() => setExpandMenu(null)}>
          <div className={`nowheel ${styles.expandMenu}`} onClick={(e) => e.stopPropagation()}>
            <Menu header="Show children">
              <Menu.Item label={`All (${hiddenChildren})`} icon="plus" onClick={() => expandWith()} />
              <Menu.Divider />
              {expandMenu.map(({ predicate, count }) => (
                <Menu.Item
                  key={predicate}
                  label={`${predicate} (${count})`}
                  icon={hiddenPredicates.has(predicate) ? 'eye-slash' : 'arrow-right'}
                  description={hiddenPredicates.has(predicate) ? 'Relation hidden by filter' : undefined}
                  onClick={() => expandWith(predicate)}
                />
              ))}
            </Menu>
          </div>
        </ClickOutsideWrapper>
      )}
    </div>
  );
};
