import React, { useState, useMemo } from 'react';
import { useStyles2, RadioButtonGroup } from '@grafana/ui';
import { getThingDetailsStyles } from '../thingDetails.styles';
import { TabHeader } from './TabLayout';

interface RawJsonTabProps {
  thing: Record<string, any>; // Improved typing over 'any'
}

/**
 * Recursively filters out OpenTwins V2 specific keys ('otv2:*') 
 * to return a clean, standard W3C WoT Thing Description.
 */
const stripOpenTwinsExtensions = (data: any): any => {
  if (data === null || typeof data !== 'object') {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map(stripOpenTwinsExtensions);
  }

  return Object.entries(data).reduce((acc, [key, value]) => {
    if (!key.startsWith('otv2:')) {
      acc[key] = stripOpenTwinsExtensions(value);
    }
    return acc;
  }, {} as Record<string, any>);
};

const enum ViewMode {
  STANDARD = 'standard',
  OPENTWINS = 'opentwins'
}

export const RawJsonTab: React.FC<RawJsonTabProps> = ({ thing }) => {
  const styles = useStyles2(getThingDetailsStyles);
  
  // State explicitly defining the two available specifications
  const [viewMode, setViewMode] = useState<ViewMode>(ViewMode.OPENTWINS);

  // Grafana RadioButtonGroup options for a modern, segmented UI look
  const viewOptions = [
    { label: 'OpenTwins V2', value: ViewMode.OPENTWINS },
    { label: 'Standard (W3C)', value: ViewMode.STANDARD },
  ];

  const displayData = useMemo(() => {
    return viewMode === ViewMode.STANDARD ? stripOpenTwinsExtensions(thing) : thing;
  }, [thing, viewMode]);

  return (
    <>
      <TabHeader
        icon="brackets-curly"
        title="Thing Description"
        subtitle="Raw JSON, with or without the OpenTwins (otv2:) extensions."
        actions={<RadioButtonGroup options={viewOptions} value={viewMode} onChange={(value) => setViewMode(value as ViewMode)} size="sm" />}
      />

      {/* JSON Output */}
      <div className={styles.innerScroll}>
      <pre className={styles.codeBlock}>
        {JSON.stringify(displayData, null, 2)}
      </pre>
      </div>
    </>
  );
};
