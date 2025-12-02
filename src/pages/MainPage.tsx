import React, { useState } from 'react';
// import { css } from '@emotion/css';
// import { GrafanaTheme2 } from '@grafana/data';
import { /*LinkButton,*/ Tab, TabContent, TabsBar/*, useStyles2*/ } from '@grafana/ui';
// import { prefixRoute } from '../utils/utils.routing';
// import { ROUTES } from '../constants';
import { testIds } from '../components/testIds';
import { PluginPage,  } from '@grafana/runtime';


import { TwinsPage } from './TwinsPage';
import { ThingsPage } from './ThingsPage';



const tabsInit = [
  { label: 'Twins', active: true },
  { label: 'Things', active: false },
];

function MainPage() {
  // const s = useStyles2(getStyles);
  const [state, updateState] = useState(tabsInit);
  

  return (
    <PluginPage>
      <div data-testid={testIds.pageOne.container}>
        Main Page
        
        <TabsBar>

          {state.map((tab, index) => {
            return <Tab
              key={index}
              label={tab.label}
              active={tab.active}
            //   counter={}
              onChange={() =>
                updateState(
                  state.map((t, idx) => ({
                    ...t,
                    active: idx === index,
                  }))
                )
              }
              
            />
            console.log(state)
        })}
        </TabsBar>

        <TabContent>
          {state[0].active && <TwinsPage />}
          {state[1].active && <ThingsPage />}
        </TabContent>
        
      </div>
    </PluginPage>
  );
}



export default MainPage;

// const getStyles = (theme: GrafanaTheme2) => ({
//   marginTop: css`
//     margin-top: ${theme.spacing(2)};
//   `,
// });
