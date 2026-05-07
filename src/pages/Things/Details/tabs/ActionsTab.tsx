import React from 'react';
import { getThingDetailsStyles } from '../thingDetailsScene.styles';
import { useStyles2 } from '@grafana/ui';

export const ActionsTab: React.FC<{ thing: any }> = ({ thing }) => {
  const styles = useStyles2(getThingDetailsStyles);
  const renderJsonBlock = (data: any) => (
    <pre className={styles.codeBlock}>
      {JSON.stringify(data, null, 2)}
    </pre>
  );

  return (
    <>
      <h3>Available Actions</h3>
      {Object.entries(thing.actions).map(([actionName, actionDef]: [string, any]) => (
        <div key={actionName} className={styles.dataCard}>
          <div className={styles.dataHeader}>{actionName}</div>
          {actionDef.description && <p style={{ margin: '0 0 8px 0' }}>{actionDef.description}</p>}
          
          {actionDef.input && (
            <div>
              <strong>Input Payload Schema:</strong>
              {renderJsonBlock(actionDef.input)}
            </div>
          )}
        </div>
      ))}
    </>
  );
};
