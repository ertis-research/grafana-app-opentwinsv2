import React, { useState, useCallback, useEffect } from 'react';
import { useStyles2, Button, Input, Modal, Icon } from '@grafana/ui';
import { getAppEvents, locationService } from '@grafana/runtime';
import { AppEvents } from '@grafana/data';
import { thingService } from 'services/thingService';
import { WoTThing } from 'utils/types';
import { getThingListStyles } from './thingsListScene.styles';

const PAGE_SIZE = 48;

interface ThingListSceneProps { }

export const ThingListScene: React.FC<ThingListSceneProps> = () => {
  const styles = useStyles2(getThingListStyles);
  const appEvents = getAppEvents();

  // --- STATE ---
  const [things, setThings] = useState<WoTThing[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Selection & Mode state
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedThings, setSelectedThings] = useState<Set<string>>(new Set());
  const [lastSelectedIndex, setLastSelectedIndex] = useState<number | null>(null);

  // Modal state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [thingsToDelete, setThingsToDelete] = useState<string[]>([]);

  // --- DATA FETCHING ---
  const fetchThings = useCallback((pageToFetch: number, searchQuery: string) => {
    thingService.getThings({ page: pageToFetch, pageSize: PAGE_SIZE, search: searchQuery })
      .then((data) => {
        setThings(data.items || []);
        setTotalPages(data.totalPages || 1);
        setTotalCount(data.totalCount || 0);
      })
      .catch((error) => {
        console.error('Failed to fetch things:', error);
        appEvents.publish({
          type: AppEvents.alertError.name,
          payload: ['Fetch Error', 'Could not load Things.'],
        });
      });
  }, [appEvents]);

  // --- DEBOUNCE SEARCH ---
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      // Solo actualizamos si el valor realmente ha cambiado
      if (activeSearch !== searchInput) {
        setActiveSearch(searchInput);
        setCurrentPage(1);

        setSelectedThings(new Set());
        setLastSelectedIndex(null);
        setIsSelectionMode(false);
      }
    }, 400); // Espera 400ms tras la última pulsación

    // Limpiamos el timeout si el usuario sigue escribiendo
    return () => clearTimeout(timeoutId);
  }, [searchInput, activeSearch]);

  useEffect(() => {
    fetchThings(currentPage, activeSearch);
  }, [currentPage, activeSearch, fetchThings]);

  // --- NAVIGATION ---
  const handleCreate = () => locationService.push(`things/new`);
  const handleView = (id: string) => locationService.push(`things/${encodeURIComponent(id)}`);

  const handleNextPage = () => currentPage < totalPages && setCurrentPage(prev => prev + 1);
  const handlePrevPage = () => currentPage > 1 && setCurrentPage(prev => prev - 1);

  // --- SELECTION LOGIC ---
  const toggleSelectionMode = () => {
    setIsSelectionMode(!isSelectionMode);
    setSelectedThings(new Set());
    setLastSelectedIndex(null);
  };

  const isAllSelected = things.length > 0 && selectedThings.size === things.length;

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedThings(new Set()); // Clear selection
    } else {
      setSelectedThings(new Set(things.map((t) => t.id))); // Select all current items
    }
  };

  const handleCardClick = (e: React.MouseEvent, id: string, index: number) => {
    // If not in selection mode, left click redirects to view
    if (!isSelectionMode) {
      handleView(id);
      return;
    }

    // If in selection mode, handle selection (including Shift+Click for zones)
    const newSelection = new Set(selectedThings);

    if (e.shiftKey && lastSelectedIndex !== null) {
      // Range selection (Zone)
      const start = Math.min(lastSelectedIndex, index);
      const end = Math.max(lastSelectedIndex, index);

      for (let i = start; i <= end; i++) {
        newSelection.add(things[i].id);
      }
    } else {
      // Single item toggle
      if (newSelection.has(id)) {
        newSelection.delete(id);
      } else {
        newSelection.add(id);
      }
      setLastSelectedIndex(index);
    }

    setSelectedThings(newSelection);
  };

  // --- DELETION LOGIC ---
  const openSingleDeleteModal = (e: React.MouseEvent, id: string) => {
    e.stopPropagation(); // Prevents card click
    setThingsToDelete([id]);
    setIsDeleteModalOpen(true);
  };

  const openBulkDeleteModal = () => {
    setThingsToDelete(Array.from(selectedThings));
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    try {
      await Promise.all(thingsToDelete.map(id => thingService.deleteThing(id)));

      appEvents.publish({
        type: AppEvents.alertSuccess.name,
        payload: ['Success', `${thingsToDelete.length} Thing(s) deleted successfully.`],
      });

      setSelectedThings(new Set());
      setIsSelectionMode(false);
      setIsDeleteModalOpen(false);
      fetchThings(currentPage, activeSearch);

    } catch (error) {
      console.error(error);
      appEvents.publish({
        type: AppEvents.alertError.name,
        payload: ['Delete Error', 'Failed to delete one or more Things.'],
      });
    }
  };

  return (
    <div className={styles.container}>
      {/* HEADER SECTION */}
      <div className={styles.headerBar}>
        <div className={styles.searchContainer}>
          <Input
            type="text"
            placeholder="Search things..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.currentTarget.value)}
            prefix={<Icon name="search" />}
          />
        </div>
        <div className={styles.headerActions}>

          {/* Contextual buttons based on Selection Mode */}
          {isSelectionMode ? (
            <>
              <Button
                variant="secondary"
                onClick={toggleSelectAll}
                icon={isAllSelected ? "square-shape" : "check-square"}
              >
                {isAllSelected ? 'Deselect All' : 'Select All'}
              </Button>
              <Button variant="secondary" onClick={toggleSelectionMode}>
                Cancel Selection
              </Button>
              <Button
                variant="destructive"
                disabled={selectedThings.size === 0}
                onClick={openBulkDeleteModal}
                icon="trash-alt"
              >
                Delete Selected ({selectedThings.size})
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={toggleSelectionMode} icon="check-square">
                Select Items
              </Button>
              <Button onClick={handleCreate} icon="plus">
                Add Thing
              </Button>
            </>
          )}

        </div>
      </div>

      {/* TOP PAGINATION */}
      <div className={styles.paginationContainer}>
        <Button variant="secondary" disabled={currentPage <= 1} onClick={handlePrevPage}>&larr; Previous</Button>
        <span className={styles.paginationText}>
          Page <strong>{currentPage}</strong> of {totalPages} <span className={styles.totalCount}>({totalCount} items)</span>
        </span>
        <Button variant="secondary" disabled={currentPage >= totalPages} onClick={handleNextPage}>Next &rarr;</Button>
      </div>

      {/* CARDS GRID */}
      <div className={styles.grid}>
        {things.map((thing, index) => {
          const isSelected = selectedThings.has(thing.id);

          // Determine the visual classes based on mode and selection
          let cardClass = styles.card;
          if (isSelectionMode) { cardClass += ` ${styles.cardSelectable}`; }
          if (isSelected) { cardClass += ` ${styles.cardSelected}`; }

          return (
            <div
              key={thing.id}
              className={cardClass}
              onClick={(e) => handleCardClick(e, thing.id, index)}
              title={isSelectionMode ? "Click to select. Shift+Click for range." : "Click to view details"}
            >

              {/* Optional visual indicator for selection mode */}
              {isSelectionMode && (
                <div className={`${styles.selectionIndicator} ${isSelected ? styles.selectionIndicatorActive : ''}`}>
                  {isSelected && '✓'}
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
              {!isSelectionMode && (
                <div className={styles.cardActions}>
                  <Button
                    variant="destructive"
                    size="sm"
                    fill="outline"
                    fullWidth
                    onClick={(e) => openSingleDeleteModal(e, thing.id)}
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
          <Button variant="secondary" disabled={currentPage <= 1} onClick={handlePrevPage}>&larr; Previous</Button>
          <span className={styles.paginationText}>
            Page <strong>{currentPage}</strong> of {totalPages} <span className={styles.totalCount}>({totalCount} items)</span>
          </span>
          <Button variant="secondary" disabled={currentPage >= totalPages} onClick={handleNextPage}>Next &rarr;</Button>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      <Modal
        title="Delete confirmation"
        isOpen={isDeleteModalOpen}
        onDismiss={() => setIsDeleteModalOpen(false)}
      >
        <p>
          Are you sure you want to delete <strong>{thingsToDelete.length}</strong> selected Thing(s)?
          This action cannot be undone.
        </p>
        <Modal.ButtonRow>
          <Button variant="secondary" fill="outline" onClick={() => setIsDeleteModalOpen(false)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={confirmDelete}>
            Confirm Delete
          </Button>
        </Modal.ButtonRow>
      </Modal>
    </div>
  );
};
