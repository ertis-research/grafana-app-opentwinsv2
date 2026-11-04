import React, { useMemo, useState } from "react";
import { Icon, Input, Tab, TabsBar, useStyles2 } from "@grafana/ui";
import { Edge, Node } from "reactflow";
import { getKnowledgeGraphStyles } from "./knowledgeGraph.styles";
import { KnowledgeGraphScene } from "./KnowledgeGraphScene";
import { predicateOf, typesOf } from "./viewFilters";

const SEARCH_THRESHOLD = 15;

interface Entry { key: string; color?: string; shown: number; total: number }

function countBy<T>(items: T[], keysOf: (item: T) => string[]) {
  const counts = new Map<string, number>();
  for (const item of items) {
    for (const k of keysOf(item)) { counts.set(k, (counts.get(k) ?? 0) + 1); }
  }
  return counts;
}

/**
 * Leyenda con filtros de visualización por tipo de nodo y por predicado.
 * Los totales salen de todo el grafo; los "shown" de lo que hay pintado ahora mismo.
 */
export const KnowledgeGraphLegend = ({ model, allNodes, allEdges, shownNodes, shownEdges, hiddenTypes, hiddenPredicates }: {
  model: KnowledgeGraphScene;
  allNodes: Node[];
  allEdges: Edge[];
  shownNodes: Node[];
  shownEdges: Edge[];
  hiddenTypes: string[];
  hiddenPredicates: string[];
}) => {
  const styles = useStyles2(getKnowledgeGraphStyles);
  const [collapsed, setCollapsed] = useState(true);
  const [tab, setTab] = useState<'types' | 'relations'>('types');
  const [query, setQuery] = useState('');

  const typeTotals = useMemo(() => countBy(allNodes, typesOf), [allNodes]);
  const predicateTotals = useMemo(() => countBy(allEdges, e => [predicateOf(e)]), [allEdges]);
  // color de cada tipo: el de un nodo cuyo tipo principal es ese
  const typeColors = useMemo(() => {
    const colors = new Map<string, string>();
    for (const n of allNodes) {
      const t = typesOf(n)[0];
      if (!colors.has(t)) { colors.set(t, n.data?.color); }
    }
    return colors;
  }, [allNodes]);

  const typeShown = useMemo(() => countBy(shownNodes, typesOf), [shownNodes]);
  const predicateShown = useMemo(() => countBy(shownEdges, e => [predicateOf(e)]), [shownEdges]);

  const isTypes = tab === 'types';
  const totals = isTypes ? typeTotals : predicateTotals;
  const shown = isTypes ? typeShown : predicateShown;
  const hidden = isTypes ? hiddenTypes : hiddenPredicates;
  const toggle = isTypes ? model.toggleType : model.togglePredicate;
  const setHidden = isTypes ? model.setTypesHidden : model.setPredicatesHidden;

  const entries: Entry[] = [...totals]
    .map(([key, total]) => ({ key, total, shown: shown.get(key) ?? 0, color: isTypes ? typeColors.get(key) : undefined }))
    .sort((a, b) => b.total - a.total || a.key.localeCompare(b.key));
  const q = query.trim().toLowerCase();
  const visibleEntries = q ? entries.filter(e => e.key.toLowerCase().includes(q)) : entries;

  const hiddenCount = hiddenTypes.length + hiddenPredicates.length;

  return (
    <div className={styles.legendAnchor}>
      <button
        className={`${styles.legendToggle} ${collapsed ? '' : styles.legendToggleActive}`}
        onClick={() => setCollapsed(c => !c)}
        title={collapsed ? 'Show legend' : 'Hide legend'}
        aria-label="Legend"
      >
        <Icon name="filter" />
        {hiddenCount > 0 && <span className={styles.legendBadge}>{hiddenCount}</span>}
      </button>
      {!collapsed && (
        <div className={`nowheel ${styles.legend}`}>
          <div className={styles.legendHeader}>
            <TabsBar>
              <Tab label="Types" active={isTypes} counter={typeTotals.size}
                onChangeTab={() => { setTab('types'); setQuery(''); }} />
              <Tab label="Relations" active={!isTypes} counter={predicateTotals.size}
                onChangeTab={() => { setTab('relations'); setQuery(''); }} />
            </TabsBar>
          </div>

          {entries.length > SEARCH_THRESHOLD && (
            <Input
              className={styles.legendSearch}
              prefix={<Icon name="search" />}
              placeholder={isTypes ? 'Filter types' : 'Filter relations'}
              value={query}
              onChange={e => setQuery(e.currentTarget.value)}
            />
          )}

          <div className={styles.legendActions}>
            <button className={styles.showMore} onClick={() => setHidden([])}>Show all</button>
            <button className={styles.showMore} onClick={() => setHidden(entries.map(e => e.key))}>Hide all</button>
          </div>

          <div className={styles.legendList}>
            {visibleEntries.map(e => {
              const isHidden = hidden.includes(e.key);
              return (
                <button
                  key={e.key}
                  className={`${styles.legendRow} ${isHidden ? styles.legendRowHidden : ''}`}
                  onClick={() => toggle(e.key)}
                  title={isHidden ? `Show ${e.key}` : `Hide ${e.key}`}
                >
                  {isTypes
                    ? <span className={styles.legendSwatch} style={{ background: e.color }} />
                    : <Icon name="arrow-right" size="sm" />}
                  <span className={styles.groupName}>{e.key}</span>
                  <span className={styles.groupCount}>{e.shown}/{e.total}</span>
                  <Icon name={isHidden ? 'eye-slash' : 'eye'} size="sm" />
                </button>
              );
            })}
            {visibleEntries.length === 0 && <div className={styles.emptyText}>No matches</div>}
          </div>
        </div>
      )}
    </div>
  );
};
