import React, { useState } from 'react';
import { RadioButtonGroup, useStyles2 } from '@grafana/ui';
import { PluginPage } from '@grafana/runtime';
import { css } from '@emotion/css';
import { testIds } from '../components/testIds';

import { TwinsPage } from './TwinsPage';
import { ThingsPage } from './ThingsPage';

function MainPage() {
  const [activeTab, setActiveTab] = useState('twins');
  const styles = useStyles2(getStyles);

  const options = [
    { label: 'Twins', value: 'twins' },
    { label: 'Things', value: 'things' },
  ];

  return (
    <PluginPage>
      <div data-testid={testIds.pageOne.container}>
        
        <div className={styles.navBar}>
          <RadioButtonGroup 
            options={options}
            value={activeTab}
            onChange={(value) => setActiveTab(value!)}
          />
        </div>

        <div className={styles.tabContent}>
          {activeTab === 'twins' && <TwinsPage />}
          {activeTab === 'things' && <ThingsPage />}
        </div>
        
      </div>
    </PluginPage>
  );
}

const getStyles = (theme: any) => ({
  navBar: css`
    margin-bottom: ${theme.spacing(2)};
  `,
  tabContent: css`
    margin-top: ${theme.spacing(2)};
  `
});

export default MainPage;