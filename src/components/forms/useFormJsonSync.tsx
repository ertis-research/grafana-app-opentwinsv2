import React, { useState } from 'react';
import { ConfirmModal } from '@grafana/ui';
import type { FormInputMode } from './ModeSwitch';

interface FormJsonSyncOptions<Fields> {
  fields: Fields;
  /** JSON document described by the form, to start the editor with. */
  toJson: (fields: Fields) => string;
  /** Form values for a JSON document, or null when the form cannot show it. */
  fromJson: (json: string) => Fields | null;
  jsonString: string;
  setJsonString: (json: string) => void;
  /** Called with the form values read back from the JSON when switching to the form. */
  onFieldsFromJson: (fields: Fields) => void;
  /** Explanation of the confirmation shown when the JSON cannot go back to the form. */
  discardMessage: string;
}

/**
 * Keeps the form and the JSON editor of a guided form in sync: switching to JSON starts from what the
 * form describes, and switching back keeps the JSON whenever the form can show it (otherwise it asks
 * before discarding the JSON changes).
 */
export function useFormJsonSync<Fields>({
  fields,
  toJson,
  fromJson,
  jsonString,
  setJsonString,
  onFieldsFromJson,
  discardMessage,
}: FormJsonSyncOptions<Fields>) {
  const [inputMode, setInputMode] = useState<FormInputMode>('form');
  const [jsonAtSwitch, setJsonAtSwitch] = useState('');
  const [isDiscardModalOpen, setDiscardModalOpen] = useState(false);

  const switchMode = (mode: FormInputMode) => {
    if (mode === inputMode) {
      return;
    }
    if (mode === 'json') {
      const json = toJson(fields);
      setJsonString(json);
      setJsonAtSwitch(json);
      setInputMode('json');
      return;
    }
    // Unchanged JSON: the form already has those values
    if (jsonString === jsonAtSwitch) {
      setInputMode('form');
      return;
    }
    const parsedFields = fromJson(jsonString);
    if (!parsedFields) {
      setDiscardModalOpen(true);
      return;
    }
    onFieldsFromJson(parsedFields);
    setInputMode('form');
  };

  const discardModal = (
    <ConfirmModal
      isOpen={isDiscardModalOpen}
      title="Discard JSON changes?"
      body={discardMessage}
      confirmText="Discard and go back"
      onConfirm={() => {
        setDiscardModalOpen(false);
        setInputMode('form');
      }}
      onDismiss={() => setDiscardModalOpen(false)}
    />
  );

  return { inputMode, switchMode, discardModal };
}
