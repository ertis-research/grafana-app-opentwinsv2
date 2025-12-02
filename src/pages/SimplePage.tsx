import React from 'react';
import { Button, Card, VerticalGroup } from '@grafana/ui';

export const SimplePage = () => {
  return (
    <VerticalGroup spacing="lg">
      <Card>
        <Card.Heading>Mi Página Principal</Card.Heading>
        <Card.Description>
          Contenido de la página
        </Card.Description>
        <Card.Actions>
          <Button variant="primary">Hacer algo</Button>
        </Card.Actions>
      </Card>
    </VerticalGroup>
  );
};
