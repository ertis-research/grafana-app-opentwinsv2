import React, { useEffect, useState } from 'react';
import { locationService } from '@grafana/runtime';
import { ThingScene } from './ThingScene';
import { ThingDetailsScene } from './ThingDetailsScene';
import { ThingFormScene } from './ThingFormScene';

interface ThingsRouterProps {
  basePath: string;
}

export const ThingsRouter: React.FC<ThingsRouterProps> = ({ basePath }) => {
  const [currentPath, setCurrentPath] = useState(locationService.getLocation().pathname);

  // Nos suscribimos a los cambios de URL nativos de Grafana
  useEffect(() => {
    const history = locationService.getHistory();
    const unsubscribe = history.listen((location: any) => {
      setCurrentPath(location.pathname);
    });
    return () => unsubscribe();
  }, []);

  // Función universal para volver a la lista
  const handleBackToList = () => {
    locationService.push(basePath);
  };

  // --- LÓGICA DE ENRUTAMIENTO LIMPIA ---
  
  // Si la ruta base es "/a/my-plugin/things" y la actual es "/a/my-plugin/things/new", 
  // extraemos exactamente el "/new"
  const subPath = currentPath.startsWith(basePath) 
    ? currentPath.substring(basePath.length) 
    : '';

  // 1. Ruta: /things/new  (CREAR)
  if (subPath === '/new') {
    return (
      <ThingFormScene 
        mode="create" 
        onSaveSuccess={handleBackToList} 
        onCancel={handleBackToList} 
      />
    );
  }

  // 2. Ruta: /things/:id/edit (EDITAR)
  if (subPath.endsWith('/edit')) {
    // Quitamos la barra inicial y el "/edit" final
    const rawId = subPath.replace(/^\//, '').replace(/\/edit$/, '');
    const thingId = decodeURIComponent(rawId);
    
    return (
      <ThingFormScene 
        mode="edit" 
        thingId={thingId} 
        onSaveSuccess={handleBackToList} 
        onCancel={handleBackToList} 
      />
    );
  }

  // 3. Ruta: /things/:id (VER DETALLES)
  if (subPath && subPath !== '/') {
    // Quitamos la barra inicial
    const rawId = subPath.replace(/^\//, '');
    const thingId = decodeURIComponent(rawId);
    
    return (
      <ThingDetailsScene 
        thingId={thingId} 
        onBack={handleBackToList} 
      />
    );
  }

  // 4. Ruta por defecto: /things (LISTA PRINCIPAL)
  return <ThingScene basePath={basePath} />;
};
