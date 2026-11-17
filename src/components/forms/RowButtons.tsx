import React from 'react';
import { Button, IconButton } from '@grafana/ui';

/** "+ Add …" button below a list of editable rows. */
export const AddButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <div>
    <Button variant="secondary" fill="text" size="sm" icon="plus" onClick={onClick}>
      {label}
    </Button>
  </div>
);

/** Remove button of an editable row; disabled rows explain that at least one is needed. */
export const RemoveButton = ({ label, disabled = false, onClick }: { label: string; disabled?: boolean; onClick: () => void }) => (
  <IconButton
    name="times"
    aria-label={`Remove ${label}`}
    tooltip={disabled ? `At least one ${label} is needed` : 'Remove'}
    disabled={disabled}
    onClick={onClick}
  />
);
