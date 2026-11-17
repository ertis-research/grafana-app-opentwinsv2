import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import {
  Alert, Button, CodeEditor, Combobox, ComboboxOption, Field, IconButton, Input, Modal, RadioButtonGroup, useStyles2,
} from '@grafana/ui';
import { WoTThing } from 'types/wot.types';
import { thingService } from 'services/thingService';
import {
  COMPARISON_OPERATORS, ComparisonOperator, describeRule, Operand, parseLiteral, SimpleRule, ThingRule, toSimpleRule, toThingRule, validateThingRule,
} from './ruleModel';

const getStyles = (theme: GrafanaTheme2) => ({
  section: css({ marginBottom: theme.spacing(2) }),
  sectionTitle: css({ fontWeight: theme.typography.fontWeightMedium, marginBottom: theme.spacing(0.5) }),
  sectionHint: css({ color: theme.colors.text.secondary, fontSize: theme.typography.bodySmall.fontSize, marginBottom: theme.spacing(1) }),
  row: css({ display: 'flex', alignItems: 'center', gap: theme.spacing(1), marginBottom: theme.spacing(1), '& > *:not(button)': { flex: 1, minWidth: 0 } }),
  operator: css({ flex: '0 0 80px !important' }),
  rowLabel: css({ flex: '0 0 auto !important', color: theme.colors.text.secondary }),
  operand: css({ display: 'flex', gap: theme.spacing(0.5), '& > *:last-child': { flex: 1, minWidth: 0 } }),
  preview: css({
    padding: theme.spacing(1, 1.5),
    borderLeft: `3px solid ${theme.colors.primary.main}`,
    background: theme.colors.background.secondary,
    fontStyle: 'italic',
    marginBottom: theme.spacing(2),
  }),
});

const OPERAND_KINDS: Array<ComboboxOption<Operand['kind']>> = [
  { value: 'value', label: 'Value' },
  { value: 'eventField', label: 'Event field' },
  { value: 'property', label: 'Property' },
];

const emptyOperand = (kind: Operand['kind']): Operand =>
  kind === 'value' ? { kind, value: '' } : kind === 'eventField' ? { kind, path: '' } : { kind, name: '' };

/** Paths of a JSON schema, e.g. `power`, `power.value`: the fields of an event payload. */
const schemaPaths = (schema: any, prefix = ''): string[] =>
  Object.entries(schema?.properties ?? {}).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return [path, ...schemaPaths(child, path)];
  });

/**
 * Payload fields of an event, read from the Thing Descriptions of the Things the subscription listens
 * to. Only a hint for the user: without sources, or if they cannot be loaded, any path can be typed.
 */
function useEventFields(thing: WoTThing, eventName: string): string[] {
  const [fields, setFields] = useState<string[]>([]);
  useEffect(() => {
    const sources = thing['otv2:subscribedEvents']?.find((s) => s['otv2:event'] === eventName)?.['otv2:source'] ?? [];
    let isCurrent = true;
    Promise.allSettled(sources.map((source) => thingService.getThingById(source))).then((results) => {
      const paths = results.flatMap((r) => (r.status === 'fulfilled' ? schemaPaths(r.value?.events?.[eventName]?.data) : []));
      if (isCurrent) {
        setFields([...new Set(paths)]);
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [thing, eventName]);
  return fields;
}

/** Keeps the typed text (e.g. "1." on the way to "1.5") and reports it as a typed literal. */
const LiteralInput = ({ value, onChange }: { value: Extract<Operand, { kind: 'value' }>['value']; onChange: (value: Extract<Operand, { kind: 'value' }>['value']) => void }) => {
  const [text, setText] = useState(value === null ? 'null' : String(value));
  // The typed text wins while it still means the stored value; otherwise (e.g. the row above was
  // removed and this input now shows another condition) the stored value is shown
  const shownText = parseLiteral(text) === value ? text : value === null ? 'null' : String(value);
  return (
    <Input
      value={shownText}
      onChange={(e) => {
        setText(e.currentTarget.value);
        onChange(parseLiteral(e.currentTarget.value));
      }}
      placeholder="e.g. 100, true or on"
    />
  );
};

const OperandInput = ({ operand, onChange, eventFields, properties, allowValue = true }: {
  operand: Operand;
  onChange: (operand: Operand) => void;
  eventFields: string[];
  properties: string[];
  /** Conditions compare a field or property, not a constant, on their left side. */
  allowValue?: boolean;
}) => {
  const styles = useStyles2(getStyles);
  const toOptions = (values: string[]) => values.map((value) => ({ value, label: value }));
  return (
    <div className={styles.operand}>
      <Combobox<Operand['kind']>
        width={16}
        options={allowValue ? OPERAND_KINDS : OPERAND_KINDS.filter((k) => k.value !== 'value')}
        value={operand.kind}
        onChange={(option) => onChange(emptyOperand(option.value))}
      />
      {operand.kind === 'value' && <LiteralInput value={operand.value} onChange={(value) => onChange({ kind: 'value', value })} />}
      {operand.kind === 'eventField' && (
        <Combobox<string>
          options={toOptions(eventFields)}
          createCustomValue
          value={operand.path || null}
          onChange={(option) => onChange({ kind: 'eventField', path: option.value })}
          placeholder="e.g. power.value"
        />
      )}
      {operand.kind === 'property' && (
        <Combobox<string>
          options={toOptions(properties)}
          value={operand.name || null}
          onChange={(option) => onChange({ kind: 'property', name: option.value })}
          placeholder="Property"
        />
      )}
    </div>
  );
};

const isOperandComplete = (operand: Operand) =>
  operand.kind === 'value' ? operand.value !== '' : operand.kind === 'eventField' ? operand.path.trim() !== '' : operand.name !== '';

/** What still prevents saving a guided rule, empty when it is complete. */
const guidedRuleProblems = (rule: SimpleRule): string[] => [
  ...(rule.event ? [] : ['Choose the event that triggers the rule.']),
  ...(rule.conditions.every((c) => isOperandComplete(c.left) && isOperandComplete(c.right)) ? [] : ['Complete or remove the empty conditions.']),
  ...(rule.updates.every((u) => u.property && isOperandComplete(u.value)) ? [] : ['Complete or remove the empty property changes.']),
  ...(rule.emits.every((e) => e.trim()) ? [] : ['Name or remove the empty emitted events.']),
  ...(rule.updates.length + rule.emits.length > 0 ? [] : ['Add at least one thing to do: set a property or emit an event.']),
];

enum EditorMode {
  GUIDED = 'guided',
  ADVANCED = 'advanced',
}

/** State of the rule being edited, reported on every change. */
export interface RuleEditorState {
  name: string;
  /** The rule, or null while it cannot be built (invalid JSON). */
  rule: ThingRule | null;
  /** What keeps it from being saved, the name included; empty when it can be saved. */
  problems: string[];
}

interface RuleEditorProps {
  thing: WoTThing;
  /** Name of the rule being edited; a new rule is created when it is absent. */
  ruleName?: string;
  /** Event a new rule starts with, e.g. when it is created from a subscription in the graph. */
  initialEvent?: string;
  rule?: ThingRule;
  onChange: (state: RuleEditorState) => void;
}

/**
 * Rule editor, guided or as JSON. Shared by the rule modal (Rules tab, Overview graph) and the Thing form.
 * It keeps its own state from the initial rule and reports every change through `onChange`.
 */
export const RuleEditor = ({ thing, ruleName, initialEvent, rule, onChange }: RuleEditorProps) => {
  const styles = useStyles2(getStyles);
  const subscribedEvents = (thing['otv2:subscribedEvents'] ?? []).map((s) => s['otv2:event']);
  const properties = Object.keys(thing.properties ?? {});
  const otherRuleNames = Object.keys(thing['otv2:rules'] ?? {}).filter((name) => name !== ruleName);

  const initialSimpleRule = rule ? toSimpleRule(rule) : undefined;
  const [name, setName] = useState(ruleName ?? '');
  const [mode, setMode] = useState(rule && !initialSimpleRule ? EditorMode.ADVANCED : EditorMode.GUIDED);
  const [simpleRule, setSimpleRule] = useState<SimpleRule>(
    initialSimpleRule ?? { description: '', event: initialEvent ?? subscribedEvents[0] ?? '', conditions: [], updates: [], emits: [] }
  );
  const [advancedText, setAdvancedText] = useState(rule && !initialSimpleRule ? JSON.stringify(rule, null, 2) : '');
  const [modeError, setModeError] = useState<string>();
  const eventFields = useEventFields(thing, simpleRule.event);

  const patch = (changes: Partial<SimpleRule>) => setSimpleRule((current) => ({ ...current, ...changes }));

  const advancedProblems = useMemo(() => {
    if (mode !== EditorMode.ADVANCED) {
      return [];
    }
    try {
      return validateThingRule(JSON.parse(advancedText));
    } catch (e) {
      return [`Invalid JSON: ${(e as Error).message}`];
    }
  }, [mode, advancedText]);

  const nameProblem = !name.trim() ? 'The rule needs a name.' : otherRuleNames.includes(name.trim()) ? 'Another rule already has this name.' : undefined;
  const problems = mode === EditorMode.GUIDED ? guidedRuleProblems(simpleRule) : advancedProblems;

  const changeMode = (next: EditorMode) => {
    setModeError(undefined);
    if (next === EditorMode.ADVANCED) {
      setAdvancedText(JSON.stringify(toThingRule(simpleRule), null, 2));
      setMode(next);
      return;
    }
    try {
      const parsed = toSimpleRule(JSON.parse(advancedText));
      if (!parsed) {
        setModeError('This rule uses logic the guided editor cannot show (OR, operations, timestamps...). Keep editing it as JSON.');
        return;
      }
      setSimpleRule(parsed);
      setMode(next);
    } catch {
      setModeError('Fix the JSON before going back to the guided editor.');
    }
  };

  const eventOptions = [...new Set([...subscribedEvents, simpleRule.event].filter(Boolean))].map((event) => ({ value: event, label: event }));

  // Reported after each change; the callback is read from a ref so a new function on every render does not loop
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  useEffect(() => {
    let builtRule: ThingRule | null = null;
    try {
      builtRule = mode === EditorMode.GUIDED ? toThingRule(simpleRule) : JSON.parse(advancedText);
    } catch {
      builtRule = null;
    }
    onChangeRef.current({ name: name.trim(), rule: builtRule, problems: [...(nameProblem ? [nameProblem] : []), ...problems] });
    // problems and nameProblem are derived from the values listed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, mode, simpleRule, advancedText, otherRuleNames.join('\n')]);

  return (
    <>
      <Field label="Name" required invalid={!!name && !!nameProblem} error={name ? nameProblem : undefined}>
        <Input autoFocus={!ruleName} value={name} onChange={(e) => setName(e.currentTarget.value)} placeholder="e.g. copyDevicePower" />
      </Field>

      <Field label="Editor">
        <RadioButtonGroup
          options={[
            { label: 'Guided', value: EditorMode.GUIDED, description: 'Build the rule step by step' },
            { label: 'Advanced (JSON)', value: EditorMode.ADVANCED, description: 'Write any JSONLogic' },
          ]}
          value={mode}
          onChange={changeMode}
        />
      </Field>
      {modeError && <Alert severity="warning" title={modeError} />}

      {mode === EditorMode.GUIDED ? (
        <>
          <Field label="Description">
            <Input value={simpleRule.description} onChange={(e) => patch({ description: e.currentTarget.value })} placeholder="What the rule is for" />
          </Field>

          <div className={styles.section}>
            <div className={styles.sectionTitle}>When</div>
            <div className={styles.sectionHint}>The rule runs every time this event arrives.</div>
            {subscribedEvents.length === 0 ? (
              <Alert severity="info" title="This Thing is not subscribed to any event">
                Rules only run on subscribed events. Subscribe to one in the Subscribed events tab first.
              </Alert>
            ) : (
              <Combobox<string> options={eventOptions} value={simpleRule.event || null} onChange={(option) => patch({ event: option.value })} />
            )}
            {simpleRule.event && !subscribedEvents.includes(simpleRule.event) && (
              <Alert severity="warning" title={`This Thing is not subscribed to ${simpleRule.event}, so the rule will never run.`} />
            )}
          </div>

          <div className={styles.section}>
            <div className={styles.sectionTitle}>Only if</div>
            <div className={styles.sectionHint}>Optional. All the conditions must hold. For OR or calculations, use the advanced editor.</div>
            {simpleRule.conditions.map((condition, index) => {
              const update = (changes: Partial<typeof condition>) =>
                patch({ conditions: simpleRule.conditions.map((c, i) => (i === index ? { ...c, ...changes } : c)) });
              return (
                <div key={index} className={styles.row}>
                  <OperandInput operand={condition.left} onChange={(left) => update({ left })} eventFields={eventFields} properties={properties} allowValue={false} />
                  <div className={styles.operator}>
                    <Combobox<ComparisonOperator>
                      options={COMPARISON_OPERATORS.map((op) => ({ value: op, label: op }))}
                      value={condition.operator}
                      onChange={(option) => update({ operator: option.value })}
                    />
                  </div>
                  <OperandInput operand={condition.right} onChange={(right) => update({ right })} eventFields={eventFields} properties={properties} />
                  <IconButton name="trash-alt" tooltip="Remove condition" onClick={() => patch({ conditions: simpleRule.conditions.filter((_, i) => i !== index) })} />
                </div>
              );
            })}
            <Button
              variant="secondary"
              size="sm"
              icon="plus"
              onClick={() => patch({ conditions: [...simpleRule.conditions, { left: emptyOperand('eventField'), operator: '>', right: emptyOperand('value') }] })}
            >
              Add condition
            </Button>
          </div>

          <div className={styles.section}>
            <div className={styles.sectionTitle}>Then</div>
            {simpleRule.updates.map((update, index) => {
              const change = (changes: Partial<typeof update>) =>
                patch({ updates: simpleRule.updates.map((u, i) => (i === index ? { ...u, ...changes } : u)) });
              return (
                <div key={`update-${index}`} className={styles.row}>
                  <span className={styles.rowLabel}>Set</span>
                  <Combobox<string>
                    options={properties.map((p) => ({ value: p, label: p }))}
                    value={update.property || null}
                    onChange={(option) => change({ property: option.value })}
                    placeholder="Property"
                  />
                  <span className={styles.rowLabel}>to</span>
                  <OperandInput operand={update.value} onChange={(value) => change({ value })} eventFields={eventFields} properties={properties} />
                  <IconButton name="trash-alt" tooltip="Remove" onClick={() => patch({ updates: simpleRule.updates.filter((_, i) => i !== index) })} />
                </div>
              );
            })}
            {simpleRule.emits.map((event, index) => (
              <div key={`emit-${index}`} className={styles.row}>
                <span className={styles.rowLabel}>Emit event</span>
                <Input
                  value={event}
                  onChange={(e) => {
                    const value = e.currentTarget.value;
                    patch({ emits: simpleRule.emits.map((current, i) => (i === index ? value : current)) });
                  }}
                  placeholder="e.g. power.updated"
                />
                <IconButton name="trash-alt" tooltip="Remove" onClick={() => patch({ emits: simpleRule.emits.filter((_, i) => i !== index) })} />
              </div>
            ))}
            <Button
              variant="secondary"
              size="sm"
              icon="plus"
              disabled={properties.length === 0}
              tooltip={properties.length === 0 ? 'This Thing has no properties to set' : undefined}
              onClick={() => patch({ updates: [...simpleRule.updates, { property: '', value: emptyOperand('eventField') }] })}
            >
              Set a property
            </Button>{' '}
            <Button variant="secondary" size="sm" icon="plus" onClick={() => patch({ emits: [...simpleRule.emits, ''] })}>
              Emit an event
            </Button>
          </div>

          {problems.length === 0 && <div className={styles.preview}>{describeRule(simpleRule)}</div>}
        </>
      ) : (
        <Field
          label="Rule (JSON)"
          description="otv2:if is JSONLogic over eventName, payload and the current property values. Each otv2:updateState value is JSONLogic too."
        >
          <CodeEditor
            language="json"
            value={advancedText}
            height={320}
            showLineNumbers
            showMiniMap={false}
            onChange={setAdvancedText}
            onBlur={setAdvancedText}
          />
        </Field>
      )}

      {problems.length > 0 && (mode === EditorMode.ADVANCED || simpleRule.event) && (
        <Alert severity={mode === EditorMode.ADVANCED ? 'error' : 'info'} title={mode === EditorMode.ADVANCED ? 'The rule is not valid' : 'To save the rule'}>
          <ul style={{ margin: 0, paddingLeft: 16 }}>
            {problems.map((problem) => <li key={problem}>{problem}</li>)}
          </ul>
        </Alert>
      )}

    </>
  );
};

interface RuleEditorModalProps {
  thing: WoTThing;
  /** Name of the rule being edited; a new rule is created when it is absent. */
  ruleName?: string;
  /** Event a new rule starts with, e.g. when it is created from a subscription in the graph. */
  initialEvent?: string;
  rule?: ThingRule;
  isSaving: boolean;
  error?: string;
  onSave: (name: string, rule: ThingRule) => void;
  onDismiss: () => void;
}

/** Rule editor in a modal, used by the Rules tab and the Overview graph. */
export const RuleEditorModal = ({ thing, ruleName, initialEvent, rule, isSaving, error, onSave, onDismiss }: RuleEditorModalProps) => {
  const [editorState, setEditorState] = useState<RuleEditorState>({ name: ruleName ?? '', rule: rule ?? null, problems: [] });
  const canSave = editorState.rule !== null && editorState.problems.length === 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (canSave && editorState.rule) {
      onSave(editorState.name, editorState.rule);
    }
  };

  return (
    <Modal title={ruleName ? `Edit rule ${ruleName}` : 'New rule'} isOpen onDismiss={onDismiss} className={css({ width: 760, maxWidth: '95vw' })}>
      <form onSubmit={submit}>
        {error && <Alert severity="error" title="The rule could not be saved">{error}</Alert>}
        <RuleEditor thing={thing} ruleName={ruleName} initialEvent={initialEvent} rule={rule} onChange={setEditorState} />
        <Modal.ButtonRow>
          <Button variant="secondary" fill="outline" onClick={onDismiss}>Cancel</Button>
          <Button type="submit" disabled={!canSave || isSaving} icon={isSaving ? 'spinner' : undefined}>Save</Button>
        </Modal.ButtonRow>
      </form>
    </Modal>
  );
};
