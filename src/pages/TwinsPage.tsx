import React from 'react';
import { LinkButton } from '@grafana/ui'; 
import { prefixRoute } from '../utils/utils.routing';
import { ROUTES } from '../constants';


export const TwinsPage = () => {
  return (
    <div>
      
      <div 
        style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          marginBottom: '20px',
        }}
      >
        <h3>Twins</h3>
        
        <LinkButton 
          variant="primary" 
           
          icon="plus"
        >
          Crear nuevo Twin
        </LinkButton>
      </div>

      <div>
        <p>
          LISTA DE TWINS
        </p>
      </div>
    </div>
  );
};