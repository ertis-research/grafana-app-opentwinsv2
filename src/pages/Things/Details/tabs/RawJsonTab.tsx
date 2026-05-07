import React from 'react';
import { getThingDetailsStyles } from '../thingDetailsScene.styles';
import { useStyles2 } from '@grafana/ui';

export const RawJsonTab: React.FC<{ thing: any }> = ({ thing }) => {
  const styles = useStyles2(getThingDetailsStyles);
  return (
    <>
      <h3>WoT TD</h3>
      <pre className={styles.codeBlock}>
        {JSON.stringify(thing, null, 2)}
      </pre>
    </>
  );
};
