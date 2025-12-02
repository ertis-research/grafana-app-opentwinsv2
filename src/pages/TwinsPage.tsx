import React from 'react';
import { /*Button, Card,*/ LinkButton } from '@grafana/ui';
import { prefixRoute } from '../utils/utils.routing';
import { ROUTES } from '../constants';

export const TwinsPage = () => {
  // const goToForm = () => {
  //   // Redirige a tu página de creación del form
  //   window.location.href = prefixRoute(ROUTES.ThingsPage);
  // };

  return (
      <div>
        <h3>Twins</h3>
        <p>Contenido de TWINS</p>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <LinkButton variant="primary" href={prefixRoute(ROUTES.TwinForm)} icon="plus">
              Crear nuevo Twin  
            </LinkButton>


          </div>
      </div>
  );
};
