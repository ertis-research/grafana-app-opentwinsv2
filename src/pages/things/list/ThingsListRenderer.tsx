import React, { ReactNode, useEffect, useRef } from 'react';
import { useStyles2, Button, Input, ConfirmModal, Icon, Checkbox, Badge, BadgeColor } from '@grafana/ui';
import { SceneComponentProps } from '@grafana/scenes';
import { WoTThing } from 'types/wot.types';
import { ThingListScene } from './ThingsListScene';
import { getThingListStyles } from './thingsList.styles';
import { getOpenTwinsPermissions } from 'utils/utils.permissions';

/** Small status label drawn over the image of a card. */
export interface ThingCardBadge {
  label: string;
  color: BadgeColor;
}

/** Variations of the list for the concrete kinds of Things (connections, inference pipelines...). */
export interface ThingListRendererOptions {
  /**
   * Status badge drawn in the corner of each card image. Receives the list scene so a list can read state it
   * loads on its own (e.g. connection statuses); return null to draw no badge, e.g. while it is still loading.
   */
  cardBadge?: (thing: WoTThing, model: ThingListScene) => ThingCardBadge | null;
  /** Shows the "Show resource things" filter; only meaningful for the generic Things list. Defaults to true. */
  showResourceThingsFilter?: boolean;
  /** Extra buttons placed in the header, before the "Add" button. */
  extraHeaderActions?: () => ReactNode;
}

const MAX_LISTED_DELETIONS = 5;

/** Builds the confirmation text naming what is about to be deleted (all of it for one, a short list for several). */
const describeDeletion = (targets: Array<{ id: string; title: string }>, entity: string): string => {
  if (targets.length === 1) {
    return `Delete the ${entity} "${targets[0].title}"? This cannot be undone.`;
  }
  const listed = targets.slice(0, MAX_LISTED_DELETIONS).map(({ title }) => `"${title}"`).join(', ');
  const remaining = targets.length - MAX_LISTED_DELETIONS;
  return `Delete ${listed}${remaining > 0 ? ` and ${remaining} more` : ''}? This cannot be undone.`;
};

export const ThingListSceneRenderer = (entityName = "Thing", selectionAllowed = false, options: ThingListRendererOptions = {}) => {
const { showResourceThingsFilter = true, extraHeaderActions, cardBadge } = options;
const ThingListRenderer = ({ model }: SceneComponentProps<ThingListScene>) => {
  const styles = useStyles2(getThingListStyles);
  // Viewers only browse: creating and deleting is hidden for them
  const { canEdit } = getOpenTwinsPermissions();

  // Extraemos todo el estado desde el modelo
  const {
    things,
    searchInput,
    showResourceThings,
    currentPage,
    totalPages,
    totalCount,
    isSelectionMode,
    selectedThings,
    isDeleteModalOpen,
    thingsToDelete,
    isDeleting,
  } = model.useState();
  const entity = entityName.toLowerCase();

  const isAllSelected = things.length > 0 && selectedThings.size === things.length;

  const gridRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) { return; }
    // Columns come from the CSS auto-fill layout, so read them back instead of duplicating card widths in JS
    const observer = new ResizeObserver(() => {
      const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length;
      if (columns > 0) { model.setGridColumns(columns); }
    });
    observer.observe(grid);
    return () => observer.disconnect();
  }, [model]);

  return (
    <div className={styles.container}>
      {/* HEADER SECTION */}
      <div className={styles.headerBar}>
        <div className={styles.searchContainer}>
          <Input
            type="text"
            placeholder={`Search ${entityName.toLocaleLowerCase()}s...`}
            value={searchInput}
            onChange={(e) => model.setSearchInput(e.currentTarget.value)}
            prefix={<Icon name="search" />}
          />
          {showResourceThingsFilter && (<Checkbox
            label='Show resource things'
            value={showResourceThings} // Note: Grafana's Checkbox specifically uses 'value' for the boolean!
            onChange={(e) => model.setShowResourceThings(e.currentTarget.checked)}
            className={styles.checkboxWrapper} 
          />)}
        </div>
        <div className={styles.headerActions}>

          {/* Contextual buttons based on Selection Mode */}
          {canEdit && selectionAllowed && isSelectionMode ? (
            <>
              <Button
                variant="secondary"
                onClick={model.toggleSelectAll}
                icon={isAllSelected ? "square-shape" : "check-square"}
              >
                {isAllSelected ? 'Deselect All' : 'Select All'}
              </Button>
              <Button variant="secondary" onClick={model.toggleSelectionMode}>
                Cancel Selection
              </Button>
              <Button
                variant="destructive"
                disabled={selectedThings.size === 0}
                onClick={model.openBulkDeleteModal}
                icon="trash-alt"
              >
                Delete Selected ({selectedThings.size})
              </Button>
            </>
          ) : (
            <>
              {canEdit && selectionAllowed ? (<Button variant="secondary" onClick={model.toggleSelectionMode} icon="check-square">
                Select Items
              </Button>) : (<></>)}
              {extraHeaderActions?.()}
              {canEdit && (
                <Button onClick={model.handleCreate} icon="plus">
                  Add {entityName.toLowerCase()}
                </Button>
              )}
            </>
          )}

        </div>
      </div>

      {/* TOP PAGINATION */}
      <div className={styles.paginationContainer}>
        <Button variant="secondary" disabled={currentPage <= 1} onClick={model.handlePrevPage}>&larr; Previous</Button>
        <span className={styles.paginationText}>
          Page <strong>{currentPage}</strong> of {totalPages} <span className={styles.totalCount}>({totalCount} items)</span>
        </span>
        <Button variant="secondary" disabled={currentPage >= totalPages} onClick={model.handleNextPage}>Next &rarr;</Button>
      </div>

      {/* CARDS GRID */}
      <div ref={gridRef} className={styles.grid}>
        {things.map((thing, index) => {
          const isSelected = selectedThings.has(thing.id);
          const badge = cardBadge?.(thing, model) ?? null;

          // Determine the visual classes based on mode and selection
          let cardClass = styles.card;
          if (isSelectionMode) { cardClass += ` ${styles.cardSelectable}`; }
          if (isSelected) { cardClass += ` ${styles.cardSelected}`; }

          return (
            <div
              key={thing.id}
              className={cardClass}
              onClick={(e) => model.handleCardClick(e, thing.id, index)}
              title={isSelectionMode ? "Click to select. Shift+Click for range." : "Click to view details"}
            >

              {/* Optional visual indicator for selection mode */}
              {isSelectionMode && (
                <div className={`${styles.selectionIndicator} ${isSelected ? styles.selectionIndicatorActive : ''}`}>
                  {isSelected && '✓'}
                </div>
              )}

              {badge && (
                <div className={styles.cardBadge}>
                  <Badge text={badge.label} color={badge.color} />
                </div>
              )}

              {thing.image ? (
                <img src={thing.image} alt={thing.title} className={styles.cardImage} />
              ) : (
                <div className={styles.cardImagePlaceholder}>📦</div>
              )}

              <div className={styles.cardContent}>
                <h3 className={styles.cardTitle} title={thing.title}>{thing.title}</h3>
                <p className={styles.cardDesc}>{thing.description || 'No description available.'}</p>

                {thing.tags && thing.tags.length > 0 && (
                  <div className={styles.cardTags}>
                    {thing.tags.map((tag: any) => <span key={tag} className={styles.tag}>{tag}</span>)}
                  </div>
                )}
              </div>

              {/* Hide individual delete buttons when in selection mode to avoid confusion */}
              {canEdit && (!selectionAllowed || !isSelectionMode) && (
                <div className={styles.cardActions}>
                  <Button
                    variant="destructive"
                    size="sm"
                    fill="outline"
                    fullWidth
                    onClick={(e) => model.openSingleDeleteModal(e, thing.id)}
                  >
                    Delete
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* BOTTOM PAGINATION */}
      {totalPages > 1 && (
        <div className={styles.paginationContainer}>
          <Button variant="secondary" disabled={currentPage <= 1} onClick={model.handlePrevPage}>&larr; Previous</Button>
          <span className={styles.paginationText}>
            Page <strong>{currentPage}</strong> of {totalPages} <span className={styles.totalCount}>({totalCount} items)</span>
          </span>
          <Button variant="secondary" disabled={currentPage >= totalPages} onClick={model.handleNextPage}>Next &rarr;</Button>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      <ConfirmModal
        isOpen={isDeleteModalOpen}
        title={thingsToDelete.length === 1 ? `Delete ${entity}` : `Delete ${thingsToDelete.length} ${entity}s`}
        body={describeDeletion(thingsToDelete, entity)}
        confirmText="Delete"
        disabled={isDeleting}
        onConfirm={model.confirmDelete}
        onDismiss={model.closeDeleteModal}
      />
    </div>
  );};
return ThingListRenderer;
};
