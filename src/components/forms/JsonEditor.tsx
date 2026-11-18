import React from 'react';
import { CodeEditor, useStyles2 } from '@grafana/ui';
import { getFormLayoutStyles } from './formLayout.styles';

/** JSON editor of a guided form, with the problem that keeps the document from being submitted. */
export const JsonEditor = ({ value, onChange, issue, height = 560, framed = true }: {
  value: string;
  onChange: (value: string) => void;
  issue: string | null;
  height?: number;
  /** Drawn in its own card. Defaults to true; pass false when it goes inside a form section. */
  framed?: boolean;
}) => {
  const styles = useStyles2(getFormLayoutStyles);
  const content = (
    <>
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
    </>
  );
  return framed ? <section className={styles.section}>{content}</section> : <div>{content}</div>;
};
