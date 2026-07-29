import React from 'react';
import { getThingDetailsStyles } from '../thingDetails.styles';
import { useStyles2 } from '@grafana/ui';

export const RulesTab: React.FC<{ thing: any }> = ({ thing }) => {
  const styles = useStyles2(getThingDetailsStyles);
  const renderJsonBlock = (data: any) => (
    <pre className={styles.codeBlock}>
      {JSON.stringify(data, null, 2)}
    </pre>
  );

  return (
    <>
      <h3>Rules & Internal Logic</h3>
      <div className={styles.innerScroll}>
        {Object.entries(thing['otv2:rules']).map(([ruleName, ruleDef]: [string, any]) => (
        <div key={ruleName} className={styles.dataCard}>
          <div className={styles.dataHeader}>Rule: {ruleName}</div>
          {renderJsonBlock(ruleDef)}
        </div>
      ))}
      </div>
    </>
  );
};
