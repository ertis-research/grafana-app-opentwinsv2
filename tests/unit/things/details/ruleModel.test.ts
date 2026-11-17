import { describeRule, parseLiteral, SimpleRule, toSimpleRule, toThingRule, validateJsonLogic, validateThingRule } from 'pages/things/details/tabs/rules/ruleModel';

const powerRule: SimpleRule = {
  description: 'Copy the power of device 2',
  event: 'power02.changed',
  conditions: [{ left: { kind: 'eventField', path: 'power.value' }, operator: '>', right: { kind: 'value', value: 0 } }],
  updates: [{ property: 'device2Power', value: { kind: 'eventField', path: 'power.value' } }],
  emits: ['power.updated'],
};

describe('toThingRule / toSimpleRule', () => {
  it('writes the JSONLogic the Things service evaluates', () => {
    expect(toThingRule(powerRule)).toEqual({
      'otv2:description': 'Copy the power of device 2',
      'otv2:if': { and: [{ '==': [{ var: 'eventName' }, 'power02.changed'] }, { '>': [{ var: 'payload.power.value' }, 0] }] },
      'otv2:then': {
        'otv2:updateState': { device2Power: { value: { var: 'payload.power.value' } } },
        'otv2:emitEvent': [{ event: 'power.updated' }],
      },
    });
  });

  it('reads back what it writes', () => {
    expect(toSimpleRule(toThingRule(powerRule))).toEqual(powerRule);
  });

  it('reads a rule with no extra conditions (only the event)', () => {
    const rule = toSimpleRule({
      'otv2:if': { '==': [{ var: 'eventName' }, 'power01.changed'] },
      'otv2:then': { 'otv2:updateState': { device1Power: { value: { var: 'payload.power.value' } } } },
    });
    expect(rule).toMatchObject({ event: 'power01.changed', conditions: [], updates: [{ property: 'device1Power' }] });
  });

  it.each([
    ['an OR condition', { 'otv2:if': { or: [{ '==': [{ var: 'eventName' }, 'a'] }, { '==': [{ var: 'eventName' }, 'b'] }] } }],
    ['an operation as new value', { 'otv2:if': { '==': [{ var: 'eventName' }, 'a'] }, 'otv2:then': { 'otv2:updateState': { p: { value: { '*': [{ var: 'payload.x' }, 2] } } } } }],
    ['a timestamp', { 'otv2:if': { '==': [{ var: 'eventName' }, 'a'] }, 'otv2:then': { 'otv2:updateState': { p: { value: 1, timestamp: 2 } } } }],
    ['invokeAction', { 'otv2:if': { '==': [{ var: 'eventName' }, 'a'] }, 'otv2:then': { 'otv2:invokeAction': [{ action: 'x' }] } }],
  ])('leaves rules with %s to the advanced editor', (_, rule) => {
    expect(toSimpleRule(rule as any)).toBeUndefined();
  });
});

describe('describeRule', () => {
  it('reads as a sentence', () => {
    expect(describeRule(powerRule)).toBe('When power02.changed arrives, if event.power.value > 0, set device2Power to event.power.value, emit power.updated.');
  });
});

describe('parseLiteral', () => {
  it('keeps numbers and booleans typed', () => {
    expect(parseLiteral('42')).toBe(42);
    expect(parseLiteral('true')).toBe(true);
    expect(parseLiteral('on')).toBe('on');
  });
});

describe('validateJsonLogic / validateThingRule', () => {
  it('accepts valid logic', () => {
    expect(validateJsonLogic({ and: [{ '>': [{ var: 'x' }, 1] }, { in: ['a', { var: 'list' }] }] })).toEqual([]);
  });

  it('reports unknown operators and objects with several operators, with their path', () => {
    expect(validateJsonLogic({ and: [{ '=>': [1, 2] }] })).toEqual(['$.and[0]: unknown operator "=>".']);
    expect(validateJsonLogic({ '>': [1, 2], '<': [1, 2] })[0]).toContain('exactly one operator');
  });

  it('checks the rule structure the service reads', () => {
    expect(validateThingRule(toThingRule(powerRule))).toEqual([]);
    expect(validateThingRule({ 'otv2:then': { 'otv2:updateState': { p: 3 } } })).toEqual([
      'otv2:if is missing: without a condition the rule never runs.',
      'otv2:updateState.p must be { "value": <JSONLogic> }.',
    ]);
  });
});
