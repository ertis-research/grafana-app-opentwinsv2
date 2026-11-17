import React from 'react';
import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { Combobox, ComboboxOption, Field, InlineSwitch, Input, RadioButtonGroup, TextArea, useStyles2 } from '@grafana/ui';
import { AffordanceCard, FieldGrid } from './AffordanceCard';
import { DATA_TYPES, DataType, PropertyFields } from './thingPayload';

export const DATA_TYPE_OPTIONS: Array<ComboboxOption<DataType>> = DATA_TYPES.map((type) => ({ label: type, value: type }));

const DEFAULT_PLACEHOLDERS: Record<DataType, string> = {
  string: '',
  number: 'e.g. 21.5',
  integer: 'e.g. 0',
  boolean: '',
  object: 'JSON, e.g. {"x": 0}',
  array: 'JSON, e.g. [1, 2]',
};

const DERIVED_LOGIC_EXAMPLE = '{ "+": [{ "var": "device1Power" }, { "var": "device2Power" }] }';

/** One property of the Thing: its data schema, initial state and, optionally, how it is derived from the others. */
export const PropertyCard = ({ property, onChange, onRemove }: {
  property: PropertyFields;
  onChange: (changes: Partial<PropertyFields>) => void;
  onRemove: () => void;
}) => {
  const styles = useStyles2(getPropertyCardStyles);
  const keptKeys = Object.keys(property.extra);
  const { isDerived } = property;

  return (
    <AffordanceCard kind="property" name={property.name} onRemove={onRemove}>
      <FieldGrid columns={3}>
        <Field noMargin label="Name" required>
          <Input value={property.name} onChange={(e) => onChange({ name: e.currentTarget.value })} />
        </Field>
        <Field noMargin label="Type">
          <Combobox
            options={DATA_TYPE_OPTIONS}
            value={property.type}
            onChange={(option: ComboboxOption<DataType>) =>
              // The initial value of the previous type rarely fits the new one
              onChange({ type: option.value, defaultValue: option.value === 'boolean' ? 'false' : '' })
            }
          />
        </Field>
        <Field noMargin label="Unit">
          <Input value={property.unit} placeholder="e.g. °C, W, rpm" onChange={(e) => onChange({ unit: e.currentTarget.value })} />
        </Field>
      </FieldGrid>
      <FieldGrid>
        <Field noMargin label="Title">
          <Input value={property.title} onChange={(e) => onChange({ title: e.currentTarget.value })} />
        </Field>
        <Field noMargin label="Initial value">
          {property.type === 'boolean' ? (
            <RadioButtonGroup
              disabled={isDerived}
              options={[{ label: 'true', value: 'true' }, { label: 'false', value: 'false' }]}
              value={property.defaultValue || 'false'}
              onChange={(value) => onChange({ defaultValue: value })}
            />
          ) : (
            <Input
              disabled={isDerived}
              value={property.defaultValue}
              // A derived property is computed, so its disabled input says so instead of a description that shifts the row
              placeholder={isDerived ? 'Computed from the expression' : DEFAULT_PLACEHOLDERS[property.type]}
              onChange={(e) => onChange({ defaultValue: e.currentTarget.value })}
            />
          )}
        </Field>
      </FieldGrid>
      <Field noMargin label="Description">
        <Input value={property.description} onChange={(e) => onChange({ description: e.currentTarget.value })} />
      </Field>

      <div className={styles.switches}>
        <InlineSwitch label="Read only" showLabel transparent value={property.readOnly} onChange={(e) => onChange({ readOnly: e.currentTarget.checked })} />
        <InlineSwitch label="Observable" showLabel transparent value={property.observable} onChange={(e) => onChange({ observable: e.currentTarget.checked })} />
        <InlineSwitch
          label="Derived from other properties"
          showLabel
          transparent
          value={isDerived}
          onChange={(e) => {
            // A derived property takes its value from the expression, so it has no initial value of its own
            onChange(e.currentTarget.checked ? { isDerived: true, defaultValue: '', readOnly: true } : { isDerived: false, derivedLogic: '' });
          }}
        />
      </div>

      {isDerived && (
        <Field
          noMargin
          label="Expression"
          required
          description="JsonLogic expression recomputed after every state update made by the rules. Its variables are property names."
        >
          <TextArea
            rows={3}
            className={styles.code}
            value={property.derivedLogic}
            placeholder={DERIVED_LOGIC_EXAMPLE}
            onChange={(e) => onChange({ derivedLogic: e.currentTarget.value })}
          />
        </Field>
      )}

      {keptKeys.length > 0 && <span className={styles.kept}>Also keeps from the JSON: {keptKeys.join(', ')}</span>}
    </AffordanceCard>
  );
};

const getPropertyCardStyles = (theme: GrafanaTheme2) => ({
  switches: css`
    display: flex;
    flex-wrap: wrap;
    gap: ${theme.spacing(1, 3)};
    align-items: center;
  `,
  code: css`
    font-family: ${theme.typography.fontFamilyMonospace};
  `,
  kept: css`
    font-size: ${theme.typography.bodySmall.fontSize};
    color: ${theme.colors.text.disabled};
  `,
});
