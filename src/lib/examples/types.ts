/**
 * A ready-made input for a tool. Examples are published as share links built at build time, so
 * they need no runtime code, and each one has a test that it shows what its label promises.
 */
export interface Example {
  /** Stable id, used in tests. */
  readonly id: string;
  /** Link text: what the example shows, in plain words. */
  readonly label: string;
  /** The tool input: HTML, CSS, or selectors joined by newlines for Specificity Wars. */
  readonly input: string;
  /** Accessible Name Wars only: which nameable element to select, by index. */
  readonly element?: number;
}
