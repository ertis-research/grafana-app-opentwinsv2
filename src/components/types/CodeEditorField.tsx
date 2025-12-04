import React from 'react';
import { CodeEditor, Field } from '@grafana/ui';
// Importa UseFormSetValue si estás en TypeScript
import { UseFormSetValue } from 'react-hook-form'; 

interface CodeEditorFieldProps {
  label: string;
  name: string;
  initialValue: any; // El objeto o string que viene del formulario
  setValue: UseFormSetValue<any>;
}

// Este componente controlará su propio estado de texto
export const CodeEditorField: React.FC<CodeEditorFieldProps> = ({ label, name, initialValue, setValue }) => {
  const [content, setContent] = React.useState(() => 
    (typeof initialValue === "object" && initialValue !== null)
      ? JSON.stringify(initialValue, null, 2)
      : initialValue || ""
  );
  const [validationError, setValidationError] = React.useState<string | null>(null);

  const isWrappedRegex = /^\s*[{[]/s;
  const endsWrappedRegex = /[}\]]\s*$/s;
  
  // 1. Estado Local (STRING)
  // Inicializamos el estado local con el valor del formulario, asegurando que sea un STRING JSON.
  const handleBlur = () => {
    let textToParse = content ? content.trim() : "";
    setValidationError(null);
    
    // Si la cadena está vacía, forzamos un objeto vacío.
    if (textToParse.length === 0) {
      textToParse = "{}";
    } 
    // Si NO empieza con { o [ Y NO termina con } o ], ASUMIMOS que es contenido de objeto sin envolver.
    // Esto es más seguro que solo comprobar { y }
    else if (!isWrappedRegex.test(textToParse) || !endsWrappedRegex.test(textToParse)) {
      // Intentamos envolver el contenido con llaves para convertirlo en un objeto.
      textToParse = `{${textToParse}}`;
    }

    try {
      const parsed = JSON.parse(textToParse);
      
      // Si el parseo es exitoso, actualizamos el formulario
      setValue(name, parsed, { shouldValidate: true });
    } catch (err) {
      // Si falla, mostramos el error
      setValidationError("Error de sintaxis JSON. Revisa comillas dobles, dos puntos y la estructura.");
      // NO ejecutamos setValue, dejando el valor anterior en el formulario.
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
        
        // El editor LEE del estado local (STRING)
        value={content} 
        
        // En cada pulsación de tecla, actualiza el estado local (STRING)
        onChange={setContent} 
        
        // Al salir del campo, ejecuta la función de guardado
        onBlur={handleBlur}
      />
    </Field>
  );
};