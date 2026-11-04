import React from 'react';
import { getThingDetailsStyles } from '../thingDetails.styles';
import { useStyles2 } from '@grafana/ui';
import { WoTThing } from 'types/wot.types';
import { TabEmptyState, TabHeader } from './TabLayout';

export const ActionsTab: React.FC<{ thing: WoTThing }> = ({ thing }) => {
  const styles = useStyles2(getThingDetailsStyles);
  const actions = Object.entries(thing.actions ?? {}) as Array<[string, any]>;

  return (
    <>
      <TabHeader icon="bolt" title="Actions" subtitle="Operations that can be invoked on this Thing." count={actions.length} />
      {actions.length === 0 ? (
        <TabEmptyState
          icon="bolt"
          title="No actions"
          message="This Thing does not declare any action. Actions are defined in its Thing Description, under actions."
        />
      ) : (
        <div className={styles.innerScroll}>
          {actions.map(([actionName, actionDef]) => (
            <div key={actionName} className={`${styles.dataCard} ${styles.noFlex}`}>
              <div className={styles.dataHeader}>{actionName}</div>
              {actionDef.description && <p style={{ margin: 0 }}>{actionDef.description}</p>}
              {actionDef.input && (
                <div>
                  <strong>Input payload schema</strong>
                  <pre className={styles.schemaBlock}>{JSON.stringify(actionDef.input, null, 2)}</pre>
                </div>
              )}
              {actionDef.output && (
                <div>
                  <strong>Output schema</strong>
                  <pre className={styles.schemaBlock}>{JSON.stringify(actionDef.output, null, 2)}</pre>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
};
