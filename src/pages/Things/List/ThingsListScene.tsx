import React, { useState, useCallback, useEffect } from 'react';
import { useStyles2 } from '@grafana/ui';
import { locationService } from '@grafana/runtime';
import { thingService } from 'services/thingService';
import { WoTThing } from 'utils/types';
import { getThingListStyles } from './thingsListScene.styles';

const PAGE_SIZE = 48;

interface ThingListSceneProps {
}

export const ThingListScene: React.FC<ThingListSceneProps> = () => {
  const styles = useStyles2(getThingListStyles);
  
  const [things, setThings] = useState<WoTThing[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const fetchThings = useCallback((pageToFetch: number, searchQuery: string) => {
    thingService.getThings({ page: pageToFetch, pageSize: PAGE_SIZE, search: searchQuery })
      .then((data) => {
        setThings(data.items || []);
        setTotalPages(data.totalPages || 1); 
        setTotalCount(data.totalCount || 0);
      })
      .catch((error) => console.error('Failed to fetch things:', error));
  }, []);

  useEffect(() => {
    fetchThings(currentPage, activeSearch);
  }, [currentPage, activeSearch, fetchThings]);

  // --- NAVEGACIÓN ---

  const handleCreate = () => locationService.push(`things/new`);
  const handleView = (id: string) => locationService.push(`things/${encodeURIComponent(id)}`);
  const handleEdit = (id: string) => locationService.push(`things/${encodeURIComponent(id)}/edit`);

  // --- OTROS MANEJADORES ---

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      setActiveSearch(searchInput);
      setCurrentPage(1);
    }
  };

  const handleNextPage = () => currentPage < totalPages && setCurrentPage(prev => prev + 1);
  const handlePrevPage = () => currentPage > 1 && setCurrentPage(prev => prev - 1);

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to delete this Thing?')) {
      await thingService.deleteThing(id);
      fetchThings(currentPage, activeSearch);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.headerBar}>
        <div className={styles.searchContainer}>
          <input 
            type="text" 
            className={styles.inputField} 
            placeholder="Search and press Enter..." 
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={handleSearchKeyDown}
          />
        </div>
        <button className={styles.primaryBtn} onClick={handleCreate}>
          + Add Thing
        </button>
      </div>

      {totalPages > 1 && (
        <div className={styles.paginationContainer}>
          <button className={styles.secondaryBtn} disabled={currentPage <= 1} onClick={handlePrevPage}>&larr; Previous</button>
          <span className={styles.paginationText}>
            Page <strong>{currentPage}</strong> of {totalPages} <span className={styles.totalCount}>({totalCount} items)</span>
          </span>
          <button className={styles.secondaryBtn} disabled={currentPage >= totalPages} onClick={handleNextPage}>Next &rarr;</button>
        </div>
      )}

      <div className={styles.grid}>
        {things.map((thing) => (
          <div key={thing.id} className={styles.card}>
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

            {/* BOTONES CON LAS NUEVAS RUTAS */}
            <div className={styles.cardActions}>
              <button className={styles.smallBtn} onClick={() => handleView(thing.id)}>View</button>
              <button className={styles.smallBtn} onClick={() => handleEdit(thing.id)}>Edit</button>
              <button className={styles.smallDangerBtn} onClick={() => handleDelete(thing.id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>

      {totalPages > 1 && (
        <div className={styles.paginationContainer}>
          <button className={styles.secondaryBtn} disabled={currentPage <= 1} onClick={handlePrevPage}>&larr; Previous</button>
          <span className={styles.paginationText}>
            Page <strong>{currentPage}</strong> of {totalPages} <span className={styles.totalCount}>({totalCount} items)</span>
          </span>
          <button className={styles.secondaryBtn} disabled={currentPage >= totalPages} onClick={handleNextPage}>Next &rarr;</button>
        </div>
      )}
    </div>
  );
};
