import type { RunFeature } from './ludwigRun';

/** Text typed for each input of a model, by input name. */
export type Row = Record<string, string>;

/** An input that cannot be sent to the model: left empty, or not a number where one is expected. */
export interface TryInputProblem {
  rowIndex: number;
  inputName: string;
  kind: 'missing' | 'invalid';
}

/** A row with every input empty, except yes/no inputs, which always have an answer. */
export const emptyRow = (inputs: RunFeature[]): Row =>
  Object.fromEntries(inputs.map((input) => [input.name, input.type === 'binary' ? 'false' : '']));

/** Value sent to the model for what was typed: numbers and yes/no as such, the rest as text. */
export function typedValue(type: string, text: string): unknown {
  if (type === 'number' && text.trim() !== '' && !Number.isNaN(Number(text))) {
    return Number(text);
  }
  if (type === 'binary') {
    return text === 'true';
  }
  return text;
}

/**
 * Inputs that must be fixed before predicting. An empty input is never sent: Ludwig would fill the gap
 * silently and answer with a confident prediction about data the user never gave.
 */
export function findTryInputProblems(inputs: RunFeature[], rows: Row[]): TryInputProblem[] {
  const problems: TryInputProblem[] = [];
  rows.forEach((row, rowIndex) => {
    for (const input of inputs) {
      if (input.type === 'binary') {
        continue;
      }
      const text = (row[input.name] ?? '').trim();
      if (text === '') {
        problems.push({ rowIndex, inputName: input.name, kind: 'missing' });
      } else if (input.type === 'number' && Number.isNaN(Number(text))) {
        problems.push({ rowIndex, inputName: input.name, kind: 'invalid' });
      }
    }
  });
  return problems;
}

const joinNames = (names: string[]): string =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

/** Short warning that says what is missing or wrong; undefined when there are no problems. */
export function describeTryInputProblems(problems: TryInputProblem[], rowCount: number): string | undefined {
  if (problems.length === 0) {
    return undefined;
  }
  const rowIndexes = [...new Set(problems.map((problem) => problem.rowIndex))].sort((a, b) => a - b);
  const parts: string[] = [];
  for (const rowIndex of rowIndexes) {
    const suffix = rowCount > 1 ? ` (row ${rowIndex + 1})` : '';
    const inRow = problems.filter((problem) => problem.rowIndex === rowIndex);
    const missing = inRow.filter((problem) => problem.kind === 'missing').map((problem) => problem.inputName);
    const invalid = inRow.filter((problem) => problem.kind === 'invalid').map((problem) => problem.inputName);
    if (missing.length > 0) {
      parts.push(`Fill in ${joinNames(missing)}${suffix}`);
    }
    if (invalid.length > 0) {
      parts.push(`${joinNames(invalid)} must be a number${suffix}`);
    }
  }
  return parts.join('. ');
}
