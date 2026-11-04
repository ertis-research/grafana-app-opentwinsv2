/**
 * OpenTwins rules (`otv2:rules`) and the simplified form the guided editor works with.
 *
 * The Things service evaluates a rule when an event the Thing is subscribed to arrives: `otv2:if` is
 * JSONLogic over `{ eventName, payload, ...currentPropertyValues }` and, when it is true, `otv2:then`
 * updates properties (their values are JSONLogic too) and emits events. Only rules shaped as
 * "when event E, if all these comparisons hold, set/emit" fit the guided editor; the rest are edited
 * as JSON (advanced mode).
 */

export interface ThingRule {
  'otv2:description'?: string;
  'otv2:if'?: unknown;
  'otv2:then'?: {
    'otv2:updateState'?: Record<string, { value?: unknown; timestamp?: unknown }>;
    'otv2:emitEvent'?: Array<{ event: string; data?: unknown }>;
    'otv2:invokeAction'?: unknown[];
  };
}

/** Something read in a condition or used as a new property value. */
export type Operand =
  | { kind: 'value'; value: string | number | boolean | null }
  /** Path inside the event payload, without the `payload.` prefix (e.g. `power.value`). */
  | { kind: 'eventField'; path: string }
  /** Current value of a property of the Thing. */
  | { kind: 'property'; name: string };

export const COMPARISON_OPERATORS = ['==', '!=', '>', '>=', '<', '<='] as const;
export type ComparisonOperator = (typeof COMPARISON_OPERATORS)[number];

export interface RuleCondition {
  left: Operand;
  operator: ComparisonOperator;
  right: Operand;
}

export interface SimpleRule {
  description: string;
  /** Event that triggers the rule. */
  event: string;
  /** All of them must hold (AND). */
  conditions: RuleCondition[];
  updates: Array<{ property: string; value: Operand }>;
  emits: string[];
}

const PAYLOAD_PREFIX = 'payload.';

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Single-key object `{ operator: args }`, the shape of every JSONLogic operation. */
const asOperation = (value: unknown): [string, unknown] | undefined => {
  if (!isPlainObject(value)) {
    return undefined;
  }
  const keys = Object.keys(value);
  return keys.length === 1 ? [keys[0], value[keys[0]]] : undefined;
};

const operandToLogic = (operand: Operand): unknown => {
  switch (operand.kind) {
    case 'value':
      return operand.value;
    case 'eventField':
      return { var: operand.path ? `${PAYLOAD_PREFIX}${operand.path}` : 'payload' };
    case 'property':
      return { var: operand.name };
  }
};

const operandFromLogic = (logic: unknown): Operand | undefined => {
  if (logic === null || ['string', 'number', 'boolean'].includes(typeof logic)) {
    return { kind: 'value', value: logic as string | number | boolean | null };
  }
  const operation = asOperation(logic);
  if (!operation || operation[0] !== 'var' || typeof operation[1] !== 'string') {
    return undefined;
  }
  const path = operation[1];
  if (path === 'eventName') {
    return undefined;
  }
  if (path === 'payload' || path.startsWith(PAYLOAD_PREFIX)) {
    return { kind: 'eventField', path: path.slice(PAYLOAD_PREFIX.length) };
  }
  return { kind: 'property', name: path };
};

const eventConditionLogic = (event: string) => ({ '==': [{ var: 'eventName' }, event] });

const eventOfCondition = (logic: unknown): string | undefined => {
  const operation = asOperation(logic);
  if (operation?.[0] !== '==' || !Array.isArray(operation[1]) || operation[1].length !== 2) {
    return undefined;
  }
  const [left, right] = operation[1];
  return asOperation(left)?.[0] === 'var' && asOperation(left)?.[1] === 'eventName' && typeof right === 'string' ? right : undefined;
};

/** Rule stored in the Thing Description for a guided-editor rule. */
export function toThingRule(rule: SimpleRule): ThingRule {
  const comparisons = rule.conditions.map(({ left, operator, right }) => ({ [operator]: [operandToLogic(left), operandToLogic(right)] }));
  const updates = Object.fromEntries(rule.updates.map(({ property, value }) => [property, { value: operandToLogic(value) }]));
  return {
    ...(rule.description.trim() ? { 'otv2:description': rule.description.trim() } : {}),
    'otv2:if': comparisons.length > 0 ? { and: [eventConditionLogic(rule.event), ...comparisons] } : eventConditionLogic(rule.event),
    'otv2:then': {
      ...(rule.updates.length > 0 ? { 'otv2:updateState': updates } : {}),
      ...(rule.emits.length > 0 ? { 'otv2:emitEvent': rule.emits.map((event) => ({ event })) } : {}),
    },
  };
}

/** Guided-editor form of a stored rule, or `undefined` when it only fits the advanced editor. */
export function toSimpleRule(rule: ThingRule): SimpleRule | undefined {
  const condition = rule['otv2:if'];
  let event = eventOfCondition(condition);
  const conditions: RuleCondition[] = [];

  if (event === undefined) {
    const and = asOperation(condition);
    if (and?.[0] !== 'and' || !Array.isArray(and[1]) || and[1].length < 2) {
      return undefined;
    }
    const [first, ...rest] = and[1];
    event = eventOfCondition(first);
    if (event === undefined) {
      return undefined;
    }
    for (const comparison of rest) {
      const operation = asOperation(comparison);
      if (!operation || !COMPARISON_OPERATORS.includes(operation[0] as ComparisonOperator) || !Array.isArray(operation[1]) || operation[1].length !== 2) {
        return undefined;
      }
      const left = operandFromLogic(operation[1][0]);
      const right = operandFromLogic(operation[1][1]);
      if (!left || left.kind === 'value' || !right) {
        return undefined;
      }
      conditions.push({ left, operator: operation[0] as ComparisonOperator, right });
    }
  }

  const then = rule['otv2:then'] ?? {};
  // invokeAction is not run by the services yet, and emitEvent data or timestamps have no guided field
  if (Object.keys(then).some((key) => key !== 'otv2:updateState' && key !== 'otv2:emitEvent')) {
    return undefined;
  }
  const updates: SimpleRule['updates'] = [];
  for (const [property, update] of Object.entries(then['otv2:updateState'] ?? {})) {
    const value = isPlainObject(update) && Object.keys(update).every((key) => key === 'value') ? operandFromLogic(update.value) : undefined;
    if (!value) {
      return undefined;
    }
    updates.push({ property, value });
  }
  const emitted = then['otv2:emitEvent'] ?? [];
  if (!Array.isArray(emitted) || emitted.some((e) => !isPlainObject(e) || typeof e.event !== 'string' || Object.keys(e).length !== 1)) {
    return undefined;
  }

  return { description: rule['otv2:description'] ?? '', event, conditions, updates, emits: emitted.map((e) => e.event) };
}

export const describeOperand = (operand: Operand): string => {
  switch (operand.kind) {
    case 'value':
      return typeof operand.value === 'string' ? `"${operand.value}"` : String(operand.value);
    case 'eventField':
      return operand.path ? `event.${operand.path}` : 'the event payload';
    case 'property':
      return operand.name;
  }
};

/** Human sentence of a guided rule, e.g. "When power.changed arrives, if event.power > 10, set power to event.power". */
export function describeRule(rule: SimpleRule): string {
  const conditions = rule.conditions.map((c) => `${describeOperand(c.left)} ${c.operator} ${describeOperand(c.right)}`);
  const effects = [
    ...rule.updates.map((u) => `set ${u.property} to ${describeOperand(u.value)}`),
    ...rule.emits.map((event) => `emit ${event}`),
  ];
  return [
    `When ${rule.event} arrives`,
    conditions.length > 0 ? `, if ${conditions.join(' and ')}` : '',
    `, ${effects.length > 0 ? effects.join(', ') : 'do nothing'}.`,
  ].join('');
}

/** Typed literal for what the user wrote: numbers and booleans are not kept as text. */
export function parseLiteral(text: string): string | number | boolean | null {
  const trimmed = text.trim();
  if (trimmed === 'true' || trimmed === 'false') {
    return trimmed === 'true';
  }
  if (trimmed === 'null') {
    return null;
  }
  return trimmed !== '' && !Number.isNaN(Number(trimmed)) ? Number(trimmed) : text;
}

/** Operators of the JSONLogic library the Things service runs (json-everything JsonLogic). */
const JSON_LOGIC_OPERATORS = new Set([
  'var', 'missing', 'missing_some',
  'if', '?:', '==', '===', '!=', '!==', '!', '!!', 'or', 'and',
  '>', '>=', '<', '<=', 'max', 'min', '+', '-', '*', '/', '%',
  'map', 'filter', 'reduce', 'all', 'none', 'some', 'merge', 'in', 'cat', 'substr', 'log',
]);

/** Problems of a JSONLogic expression, with the JSON path where each one is. */
export function validateJsonLogic(logic: unknown, path = '$'): string[] {
  if (Array.isArray(logic)) {
    return logic.flatMap((item, index) => validateJsonLogic(item, `${path}[${index}]`));
  }
  if (!isPlainObject(logic)) {
    return [];
  }
  const keys = Object.keys(logic);
  if (keys.length !== 1) {
    return [`${path}: an operation must have exactly one operator, found ${keys.length === 0 ? 'none' : keys.join(', ')}.`];
  }
  const [operator] = keys;
  if (!JSON_LOGIC_OPERATORS.has(operator)) {
    return [`${path}: unknown operator "${operator}".`];
  }
  return validateJsonLogic(logic[operator], `${path}.${operator}`);
}

/** Problems of a rule written in the advanced editor, checked against what the Things service reads. */
export function validateThingRule(rule: unknown): string[] {
  if (!isPlainObject(rule)) {
    return ['The rule must be a JSON object.'];
  }
  const problems: string[] = [];
  const unknownKeys = Object.keys(rule).filter((key) => !['otv2:description', 'otv2:if', 'otv2:then'].includes(key));
  if (unknownKeys.length > 0) {
    problems.push(`Unknown keys: ${unknownKeys.join(', ')}. A rule only has otv2:description, otv2:if and otv2:then.`);
  }
  if (rule['otv2:description'] !== undefined && typeof rule['otv2:description'] !== 'string') {
    problems.push('otv2:description must be a text.');
  }
  if (rule['otv2:if'] === undefined) {
    problems.push('otv2:if is missing: without a condition the rule never runs.');
  } else {
    problems.push(...validateJsonLogic(rule['otv2:if'], 'otv2:if'));
  }

  const then = rule['otv2:then'];
  if (then === undefined) {
    return problems;
  }
  if (!isPlainObject(then)) {
    return [...problems, 'otv2:then must be an object.'];
  }
  const unknownEffects = Object.keys(then).filter((key) => !['otv2:updateState', 'otv2:emitEvent', 'otv2:invokeAction'].includes(key));
  if (unknownEffects.length > 0) {
    problems.push(`Unknown keys in otv2:then: ${unknownEffects.join(', ')}.`);
  }
  const updates = then['otv2:updateState'];
  if (updates !== undefined) {
    if (!isPlainObject(updates)) {
      problems.push('otv2:updateState must map each property to { "value": ... }.');
    } else {
      Object.entries(updates).forEach(([property, update]) => {
        if (!isPlainObject(update) || !('value' in update)) {
          problems.push(`otv2:updateState.${property} must be { "value": <JSONLogic> }.`);
          return;
        }
        problems.push(...validateJsonLogic(update.value, `otv2:updateState.${property}.value`));
        if (update.timestamp !== undefined) {
          problems.push(...validateJsonLogic(update.timestamp, `otv2:updateState.${property}.timestamp`));
        }
      });
    }
  }
  const emitted = then['otv2:emitEvent'];
  if (emitted !== undefined && (!Array.isArray(emitted) || emitted.some((e) => !isPlainObject(e) || typeof e.event !== 'string' || !e.event))) {
    problems.push('otv2:emitEvent must be a list of { "event": "<name>" }.');
  }
  return problems;
}
