import React from 'react';
import { getThingDetailsStyles } from '../thingDetails.styles';
import { useStyles2 } from '@grafana/ui';

export const RelationsTab: React.FC<{ thing: any }> = ({ thing }) => {
  const styles = useStyles2(getThingDetailsStyles);
  return (
    <>
      <h3>Linked Resources (Relations)</h3>
      <div className={styles.innerScroll}>
      {thing.links.map((link: any, index: number) => (
        <div key={index} className={`${styles.dataCard} ${styles.noFlex}`}>
          <div className={styles.dataHeader}>Relation: {link.rel}</div>
          <div><strong>Resource:</strong> <a href={link.href} target="_blank" rel="noreferrer" style={{ color: '#3274d9' }}>{link.href}</a></div>
          {link.type && <div><strong>Content Type:</strong> <span className={styles.badge}>{link.type}</span></div>}
        </div>
      ))}
      </div>
    </>
  );
};
