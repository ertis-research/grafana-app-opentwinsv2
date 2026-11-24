import { Alert, Button, Combobox, ComboboxOption, Dropdown, Field, Input, Menu, Modal } from "@grafana/ui";
import React, { useCallback, useRef, useState } from "react";
import { shapesService } from "services/shapesService";
import { UrnInput } from "pages/twins/form/UrnInput";

/** RDF serializations an item can be imported from. */
export type ImportFormat = 'ttl';

interface ImportFormatInfo {
  label: string;
  /** Value for the file input's `accept` attribute. */
  accept: string;
}

export const IMPORT_FORMATS: Record<ImportFormat, ImportFormatInfo> = {
  ttl: { label: 'Turtle (TTL)', accept: '.ttl' },
};

/** Everything the API needs to create an item from an uploaded file. */
export interface ImportRequest {
  id: string;
  format: ImportFormat;
  file: File;
  /** Shape Graph the imported graph must conform to; skipped when undefined. */
  shapeId?: string;
}

export interface ImportButtonProps {
  /** Name of the imported entity, used in the modal texts (e.g. "twin"). */
  entityName: string;
  /** Formats offered in the dropdown, in display order. */
  formats: ImportFormat[];
  /** Shows the optional Shape Graph selector to validate the import. */
  allowShapeValidation?: boolean;
  /** Fixes the `urn:` prefix in the ID field, as twins and Things require it. */
  requireUrnId?: boolean;
  /** Placeholder of the URN ID field (only used with `requireUrnId`). */
  idPlaceholder?: string;
  /** Help text shown under the ID field in the modal. */
  idDescription?: string;
  /** Stretches the button to the full width of its container. */
  fullWidth?: boolean;
  /** Creates the item; a rejection keeps the modal open and shows the error. */
  onImport: (request: ImportRequest) => Promise<void>;
}

/** Strips the "Error <status>: " prefix added by the API client, the backend text is already descriptive. */
function describeImportError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  return message.replace(/^Error \d+:\s*/, '') || 'Unknown error';
}

interface ImportModalProps extends Omit<ImportButtonProps, 'formats' | 'fullWidth'> {
  format: ImportFormat;
  onDismiss: () => void;
}

const ImportModal = ({ entityName, format, allowShapeValidation, requireUrnId, idPlaceholder = 'dev:ops:my-twin', idDescription, onImport, onDismiss }: ImportModalProps) => {
  const [itemId, setItemId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [shape, setShape] = useState<ComboboxOption<string> | null>(null);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { label, accept } = IMPORT_FORMATS[format];

  const loadShapeOptions = useCallback(async (search: string): Promise<Array<ComboboxOption<string>>> => {
    const { items } = await shapesService.getShapeGraphs({ search: search || undefined, pageSize: 20 });
    return items.map(s => ({ value: s.shapeId, label: s.shapeId, description: `${s.countShapes} shapes` }));
  }, []);

  const submit = async () => {
    if (!file || !itemId.trim()) { return; }
    setImporting(true);
    setError(null);
    try {
      await onImport({ id: itemId.trim(), format, file, shapeId: shape?.value });
      onDismiss();
    } catch (err) {
      setError(describeImportError(err));
      setImporting(false);
    }
  };

  return (
    <Modal title={`Import ${entityName} from ${label}`} isOpen onDismiss={importing ? () => {} : onDismiss}>
      {error && <Alert severity="error" title={`Failed to import ${entityName}`}>{error}</Alert>}
      <Field label={`${entityName.charAt(0).toUpperCase() + entityName.slice(1)} ID`} description={idDescription} required>
        {requireUrnId
          ? <UrnInput value={itemId} onChange={setItemId} placeholder={idPlaceholder} autoFocus />
          : <Input value={itemId} onChange={e => setItemId(e.currentTarget.value)} autoFocus />}
      </Field>
      {allowShapeValidation && (
        <Field label="Shape Graph" description="Optional. The graph is validated against it before being created.">
          <Combobox
            value={shape}
            options={loadShapeOptions}
            onChange={(option: ComboboxOption<string> | null) => setShape(option)}
            isClearable
            placeholder="No validation"
          />
        </Field>
      )}
      <Field label="File" required>
        <div>
          <Button variant="secondary" icon="upload" onClick={() => fileInputRef.current?.click()}>
            {file ? file.name : `Select ${accept} file`}
          </Button>
          <input
            type="file"
            accept={accept}
            style={{ display: 'none' }}
            ref={fileInputRef}
            onChange={e => setFile(e.target.files?.[0] ?? null)}
          />
        </div>
      </Field>
      <Modal.ButtonRow>
        <Button variant="secondary" fill="outline" onClick={onDismiss} disabled={importing}>Cancel</Button>
        <Button icon={importing ? 'spinner' : 'import'} onClick={submit} disabled={importing || !file || !itemId.trim()}>
          {importing ? 'Importing...' : 'Import'}
        </Button>
      </Modal.ButtonRow>
    </Modal>
  );
};

/**
 * Dropdown button that creates a new item from a file in one of the given formats.
 * Each format opens a modal to provide the identifier and the file.
 */
export const ImportButton = ({ formats, fullWidth, ...modalProps }: ImportButtonProps) => {
  const [openFormat, setOpenFormat] = useState<ImportFormat | null>(null);

  const menu = (
    <Menu>
      {formats.map((format) => (
        <Menu.Item key={format} label={IMPORT_FORMATS[format].label} onClick={() => setOpenFormat(format)} />
      ))}
    </Menu>
  );

  return (
    <>
      <Dropdown overlay={menu} placement="bottom-end">
        <Button variant="secondary" icon="upload" fullWidth={fullWidth}>Import</Button>
      </Dropdown>
      {openFormat && <ImportModal {...modalProps} format={openFormat} onDismiss={() => setOpenFormat(null)} />}
    </>
  );
};
