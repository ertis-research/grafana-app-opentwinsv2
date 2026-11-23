import { describeTryInputProblems, emptyRow, findTryInputProblems, typedValue } from 'pages/machineLearning/models/list/tryItInputs';

const inputs = [
  { name: 'temperature', type: 'number' },
  { name: 'rpm', type: 'number' },
  { name: 'running', type: 'binary' },
];

describe('findTryInputProblems', () => {
  it('reports every empty input except binary ones', () => {
    const problems = findTryInputProblems(inputs, [emptyRow(inputs)]);
    expect(problems).toEqual([
      { rowIndex: 0, inputName: 'temperature', kind: 'missing' },
      { rowIndex: 0, inputName: 'rpm', kind: 'missing' },
    ]);
  });

  it('treats whitespace as empty', () => {
    const problems = findTryInputProblems(inputs, [{ temperature: '   ', rpm: '1', running: 'true' }]);
    expect(problems).toEqual([{ rowIndex: 0, inputName: 'temperature', kind: 'missing' }]);
  });

  it('never reports a binary input', () => {
    expect(findTryInputProblems([{ name: 'running', type: 'binary' }], [{ running: '' }])).toEqual([]);
  });

  it('reports a number that is not numeric as invalid', () => {
    const problems = findTryInputProblems(inputs, [{ temperature: '21.5', rpm: 'abc', running: 'false' }]);
    expect(problems).toEqual([{ rowIndex: 0, inputName: 'rpm', kind: 'invalid' }]);
  });

  it('reports nothing when everything is filled in', () => {
    expect(findTryInputProblems(inputs, [{ temperature: '21.5', rpm: '1200', running: 'true' }])).toEqual([]);
  });
});

describe('describeTryInputProblems', () => {
  it('is undefined without problems', () => {
    expect(describeTryInputProblems([], 1)).toBeUndefined();
  });

  it('lists the missing inputs of a single row without a row number', () => {
    const problems = findTryInputProblems(inputs, [emptyRow(inputs)]);
    expect(describeTryInputProblems(problems, 1)).toBe('Fill in temperature and rpm');
  });

  it('names the row when there are several', () => {
    const rows = [
      { temperature: '1', rpm: '2', running: 'true' },
      { temperature: '', rpm: '', running: 'true' },
    ];
    expect(describeTryInputProblems(findTryInputProblems(inputs, rows), 2)).toBe('Fill in temperature and rpm (row 2)');
  });

  it('describes invalid numbers', () => {
    const problems = findTryInputProblems(inputs, [{ temperature: '1', rpm: 'abc', running: 'true' }]);
    expect(describeTryInputProblems(problems, 1)).toBe('rpm must be a number');
    expect(describeTryInputProblems(problems, 2)).toBe('rpm must be a number (row 1)');
  });
});

describe('typedValue', () => {
  it('converts numbers and yes/no, and keeps the rest as text', () => {
    expect(typedValue('number', '21.5')).toBe(21.5);
    expect(typedValue('binary', 'true')).toBe(true);
    expect(typedValue('category', 'warning')).toBe('warning');
  });
});
