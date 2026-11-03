import React from 'react';
import { Input } from '@grafana/ui';

import { REQUIRED_ID_PREFIX } from './twinJsonLd';

interface UrnInputProps {
  /** Full identifier, including the `urn:` prefix (empty while the user has not typed anything). */
  value: string;
  onChange: (value: string) => void;
  /** Example of the part after `urn:`. */
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
  invalid?: boolean;
  disabled?: boolean;
  'aria-label'?: string;
}

/**
 * Input for twin and Thing IDs. The `urn:` prefix is fixed in front of the field, so the user only
 * types the rest and cannot produce an ID without it. Pasting a full URN does not duplicate it.
 */
export const UrnInput = ({ value, onChange, ...rest }: UrnInputProps) => {
  // IDs not starting with the prefix (e.g. from a pasted Thing Description) are shown as they are
  // and become URNs on the next edit
  const suffix = value.startsWith(REQUIRED_ID_PREFIX) ? value.slice(REQUIRED_ID_PREFIX.length) : value;

  return (
    <Input
      {...rest}
      prefix={REQUIRED_ID_PREFIX}
      value={suffix}
      onChange={(e) => {
        const typed = e.currentTarget.value.trim().replace(/^urn:/i, '');
        onChange(typed ? `${REQUIRED_ID_PREFIX}${typed}` : '');
      }}
    />
  );
};
