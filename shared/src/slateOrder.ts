/**
 * Ordering of scene numbers and shot codes.
 *
 * @packageDocumentation
 */
const collator = new Intl.Collator('en', { numeric: true });

/**
 * Compares two scene numbers or shot codes the way a crew reads them: `4`, `4A`, `4B`, `10`. Plain
 * text order would put `10` before `4`.
 *
 * @param a - First number or code.
 * @param b - Second number or code.
 * @returns A negative number, zero or a positive number, for `Array.prototype.sort`.
 */
export function compareSlateCodes(a: string, b: string): number {
  return collator.compare(a, b);
}
