// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ValueTransformer } from 'typeorm';

// PostgreSQL returns DECIMAL columns as strings (e.g. "265.50") so that no
// precision is lost. Money and litres are easier to use as numbers, so this
// transformer converts the string back to a number whenever a row is read.
export const numericTransformer: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) =>
    value === null || value === undefined ? value : Number(value),
};
