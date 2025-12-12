import React from 'react';
import { CodeEditor, Field } from '@grafana/ui';
import { UseFormSetValue } from 'react-hook-form'; 

interface CodeEditorFieldProps {
  label: string;
  name: string;
  initialValue: any;
  setValue: UseFormSetValue<any>;
}

export const CodeEditorField: React.FC<CodeEditorFieldProps> = ({ label, name, initialValue, setValue }) => {
  const [content, setContent] = React.useState(() => 
    (typeof initialValue === "object" && initialValue !== null)
      ? JSON.stringify(initialValue, null, 2)
      : initialValue || ""
  );
  const [validationError, setValidationError] = React.useState<string | null>(null);

  const isWrappedRegex = /^\s*[{[]/s;
  const endsWrappedRegex = /[}\]]\s*$/s;

  const handleBlur = () => {
    let textToParse = content ? content.trim() : "";
    setValidationError(null);
    
    if (textToParse.length === 0) {
      textToParse = "{}";
    } 
    
    else if (!isWrappedRegex.test(textToParse) || !endsWrappedRegex.test(textToParse)) {
      textToParse = `{${textToParse}}`;
    }

    try {
      const parsed = JSON.parse(textToParse);
      
      setValue(name, parsed, { shouldValidate: true });
    } catch (err) {
      setValidationError("Error de sintaxis JSON. Revisa comillas dobles, dos puntos y la estructura.");
    }
  };

  return (
    <Field label={label}>
      <CodeEditor
        language="json"
        height="300px"
        width="100%"
        showLineNumbers={true}
        showMiniMap={false}
        monacoOptions={{ formatOnPaste: true, formatOnType: true }}
        
        value={content} 
        onChange={setContent} 
        onBlur={handleBlur}
      />
    </Field>
  );
};