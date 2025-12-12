import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppRootProps } from '@grafana/data';
import { ROUTES } from '../../constants';
// const PageOne = React.lazy(() => import('../../pages/PageOne'));
// const PageTwo = React.lazy(() => import('../../pages/PageTwo'));
// const PageThree = React.lazy(() => import('../../pages/PageThree'));
// const PageFour = React.lazy(() => import('../../pages/PageFour'));


import { TwinsPage }  from '../../pages/TwinsPage';
import { ThingsPage }  from '../../pages/ThingsPage';
import { ThingsForm }  from '../things/Form';

const MainPage = React.lazy(() => import('../../pages/MainPage'));

function App(props: AppRootProps) {
  return (
    <Routes>
      <Route path={ROUTES.MainPage} element={<MainPage />} />
      
      <Route path={ROUTES.TwinsPage} element={<TwinsPage />} />
      <Route path={ROUTES.ThingsPage} element={<ThingsPage />} />

      <Route path={ROUTES.ThingForm} element={<ThingsForm />} />

       {/* Default page */}
      <Route path="*" element={<MainPage />} />
    </Routes>
  );
}


export default App;