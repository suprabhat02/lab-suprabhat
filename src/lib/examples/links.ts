import type { Result } from '../cascade/types';
import type { Example } from './types';

/**
 * Turns examples into share links for a tool page. Throws at build time if one doesn't encode, so
 * a broken example can never ship.
 */
export function exampleLinks(
  path: `/${string}/`,
  examples: readonly Example[],
  encode: (example: Example) => Result<string>,
): { label: string; href: string }[] {
  return examples.map((example) => {
    const encoded = encode(example);
    if (!encoded.ok)
      throw new Error(`Example "${example.id}" for ${path} does not encode: ${encoded.error.message}`);
    return { label: example.label, href: `${path}?s=${encoded.value}` };
  });
}
