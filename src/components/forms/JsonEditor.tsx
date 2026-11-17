import React from 'react';
import { CodeEditor, useStyles2 } from '@grafana/ui';
import { getFormLayoutStyles } from './formLayout.styles';

/** JSON editor of a guided form, with the problem that keeps the document from being submitted. */
export const JsonEditor = ({ value, onChange, issue, height = 560 }: {
  value: string;
  onChange: (value: string) => void;
  issue: string | null;
  height?: number;
}) => {
  const styles = useStyles2(getFormLayoutStyles);
  return (
    <section className={styles.section}>
      <CodeEditor
        value={value}
        language="json"
        height={height}
        showLineNumbers
        showMiniMap={false}
        // Monaco lets you scroll a whole screen past the last line by default
        monacoOptions={{ scrollBeyondLastLine: false }}
        onChange={onChange}
      />
      {issue && (
        <div className={styles.issue} style={{ marginTop: 16 }}>
          {issue}
        </div>
      )}
    </section>
  );
};
