/** Replaces one item of a list without mutating it. */
export const replaceAt = <T,>(items: T[], index: number, item: T): T[] => items.map((current, i) => (i === index ? item : current));

/** Removes one item of a list without mutating it. */
export const removeAt = <T,>(items: T[], index: number): T[] => items.filter((_, i) => i !== index);
