import React, { useEffect, useState } from 'react';
import { LinkButton, Alert, LoadingPlaceholder } from '@grafana/ui';
import { prefixRoute } from '../utils/utils.routing';
import { ROUTES } from '../constants';

import { getThingsService, ThingsResponse } from '../services/ThingsService';

import '../css/ThingsPage.css';

export const ThingsPage = () => {
  const [data, setData] = useState<ThingsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadThings();
  }, []);

  const loadThings = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await getThingsService();
      setData(response);
    } catch (err: any) {
      console.error(err);
      setError('Error al cargar la lista de Things.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="ertis-things-container">
      
      <div className="ertis-things-header">
        <h3>Things</h3>
        <LinkButton 
          variant="primary" 
          href={prefixRoute(ROUTES.ThingForm)} 
          icon="plus"
        >
          Crear nuevo Thing
        </LinkButton>
      </div>

      {error && (
        <Alert title="Error" severity="error">
          {error}
        </Alert>
      )}

      {isLoading && <LoadingPlaceholder text="Cargando datos..." />}

      {!isLoading && !error && data && (
        <div className="ertis-things-list">
          
          {data.items.length === 0 && (
            <div className="ertis-empty-message">
              No hay Things creados todavía.
            </div>
          )}

          {data.items.map((item, index) => (
            <div key={index} className="ertis-thing-card">
              <div className="ertis-card-title">
                
                {item.title || "Sin título"} 
              </div>
              
              <div style={{ fontSize: '12px', color: '#888' }}>
                 ID: {item.id}
              </div>
            </div>
          ))}

          {data.totalCount > 0 && (
             <div className="ertis-pagination-info">
                Total: {data.totalCount} elementos
             </div>
          )}
        </div>
      )}
    </div>
  );
};