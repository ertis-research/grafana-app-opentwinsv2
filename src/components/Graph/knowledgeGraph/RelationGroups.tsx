import React, { useState } from "react";
import { Icon, useStyles2 } from "@grafana/ui";
import { getKnowledgeGraphStyles } from "./knowledgeGraph.styles";

export interface RelationGroup {
  predicate: string;
  items: Array<{ id: string; otherId: string; otherLabel: string }>;
}

const OPEN_BY_DEFAULT_MAX = 5;
const PAGE_SIZE = 50;

/**
 * Relaciones de un nodo agrupadas por predicado, plegables y paginadas.
 */
export const RelationGroups = ({ groups, direction, onNavigate, flat = false }: {
  groups: RelationGroup[];
  direction?: 'out' | 'in';
  onNavigate: (id: string) => void;
  flat?: boolean;   // sin cabecera ni flecha: lista simple siempre abierta (p. ej. instancias)
}) => {
  const styles = useStyles2(getKnowledgeGraphStyles);
  const [open, setOpen] = useState(() =>
    new Set(groups.filter(g => flat || g.items.length <= OPEN_BY_DEFAULT_MAX).map(g => g.predicate)));
  const [limits, setLimits] = useState<Record<string, number>>({});

  const toggle = (predicate: string) => setOpen(prev => {
    const next = new Set(prev);
    if (next.has(predicate)) { next.delete(predicate); } else { next.add(predicate); }
    return next;
  });

  return (
    <div className={styles.relationsList}>
      {groups.map(({ predicate, items }) => {
        const isOpen = open.has(predicate);
        const limit = limits[predicate] ?? PAGE_SIZE;
        return (
          <div key={predicate}>
            {!flat && (
              <button className={styles.groupHeader} onClick={() => toggle(predicate)}>
                <Icon name={isOpen ? 'angle-down' : 'angle-right'} />
                <span className={styles.groupName}>{predicate}</span>
                <span className={styles.groupCount}>{items.length}</span>
              </button>
            )}
            {isOpen && (
              <div className={`${styles.groupItems} ${flat ? styles.groupItemsFlat : ''}`}>
                {items.slice(0, limit).map(r => (
                  <div key={r.id} className={styles.relationItem} onClick={() => onNavigate(r.otherId)}>
                    <span className={styles.relationTarget}>
                      {direction && (direction === 'out' ? '➔ ' : '⬅ ')}{r.otherLabel}
                    </span>
                  </div>
                ))}
                {items.length > limit && (
                  <button
                    className={styles.showMore}
                    onClick={() => setLimits(prev => ({ ...prev, [predicate]: limit + PAGE_SIZE }))}
                  >
                    Show {Math.min(PAGE_SIZE, items.length - limit)} more ({items.length - limit} left)
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
