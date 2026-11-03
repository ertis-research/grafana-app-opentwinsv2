import { AppEvents } from "@grafana/data";
import { getAppEvents } from "@grafana/runtime";
import { Button, Dropdown, Menu } from "@grafana/ui";
import React, { useState } from "react";

/** RDF serializations the OpenTwins API can export a Knowledge Graph into. */
export type ExportFormat = 'ttl' | 'jsonld' | 'nquads';

interface ExportFormatInfo {
  label: string;
  extension: string;
  mimeType: string;
}

export const EXPORT_FORMATS: Record<ExportFormat, ExportFormatInfo> = {
  ttl: { label: 'Turtle (TTL)', extension: 'ttl', mimeType: 'text/turtle' },
  jsonld: { label: 'JSON-LD', extension: 'jsonld', mimeType: 'application/ld+json' },
  nquads: { label: 'N-Quads', extension: 'nq', mimeType: 'application/n-quads' },
};

export interface ExportButtonProps {
  /** Identifier of the item to export; the button is disabled when null. */
  itemId: string | null;
  /** Formats offered in the dropdown, in display order. */
  formats: ExportFormat[];
  /** Retrieves the serialized item from the API as raw text. */
  fetchExport: (id: string, format: ExportFormat) => Promise<string>;
}

function downloadFile(content: string, fileName: string, mimeType: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  // Not appended to the DOM on purpose: Grafana intercepts anchor clicks bubbling to `document`
  // and navigates to the href, which would open the blob as a page instead of downloading it
  link.click();
  // Revoke later so the browser has time to start the download
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/**
 * Dropdown button that downloads the selected twin/ontology in one of the given RDF formats.
 */
export const ExportButton = ({ itemId, formats, fetchExport }: ExportButtonProps) => {
  const [exporting, setExporting] = useState(false);

  const exportItem = async (format: ExportFormat) => {
    if (!itemId) { return; }
    const { extension, mimeType, label } = EXPORT_FORMATS[format];
    const appEvents = getAppEvents();
    setExporting(true);
    try {
      let content = await fetchExport(itemId, format);
      // The API returns compact JSON; indent it so the downloaded file is human-readable
      if (format === 'jsonld') {
        content = JSON.stringify(JSON.parse(content), null, 2);
      }
      // Ids may contain characters that are not valid in file names (e.g. URIs)
      const safeName = itemId.replace(/[\/\\:*?"<>|]/g, '_');
      downloadFile(content, `${safeName}.${extension}`, mimeType);
      appEvents.publish({
        type: AppEvents.alertSuccess.name,
        payload: [`Exported as ${label}`, `ID: ${itemId}`],
      });
    } catch (err) {
      appEvents.publish({
        type: AppEvents.alertError.name,
        payload: [`Failed to export as ${label}`, String(err)],
      });
    } finally {
      setExporting(false);
    }
  };

  const menu = (
    <Menu>
      {formats.map((format) => (
        <Menu.Item key={format} label={EXPORT_FORMATS[format].label} onClick={() => exportItem(format)} />
      ))}
    </Menu>
  );

  const disabled = !itemId || exporting;
  const button = (
    <Button variant="secondary" icon={exporting ? "spinner" : "download-alt"} disabled={disabled}>
      {exporting ? 'Exporting...' : 'Export'}
    </Button>
  );

  // Dropdown would still open its menu from a disabled button, so only wrap it when usable
  return disabled ? button : <Dropdown overlay={menu} placement="bottom-end">{button}</Dropdown>;
};
