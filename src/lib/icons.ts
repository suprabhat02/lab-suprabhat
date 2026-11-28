/**
 * The only icons the site may use. Icon.astro maps each name to its per-icon Lucide import and
 * must cover exactly this list, so an unregistered name fails `astro check`. This file holds no
 * component imports, so plain `tsc` never has to resolve Lucide's `.astro` sources.
 */
import type { CollectionEntry } from 'astro:content';

export const ICON_NAMES = [
  'accessibility',
  'arrow-up-right',
  'book-open',
  'braces',
  'check',
  'chevron-right',
  'copy',
  'flag',
  'flask-conical',
  'hammer',
  'info',
  'layout-grid',
  'link',
  'list-checks',
  'menu',
  'moon',
  'mouse-pointer-click',
  'package',
  'plus',
  'scan-search',
  'shield-check',
  'sun',
  'swords',
  'tag',
  'user',
  'x',
] as const;

export type IconName = (typeof ICON_NAMES)[number];

export type ToolCategory = CollectionEntry<'tools'>['data']['category'];

export const CATEGORY_ICONS = {
  CSS: 'braces',
  Accessibility: 'accessibility',
} as const satisfies Record<ToolCategory, IconName>;

/**
 * The navigation sheet's icon for each tool, by slug. A tool missing here falls back to its
 * category icon, so a new tool never breaks the build or the menu.
 */
const TOOL_NAV_ICONS: Readonly<Record<string, IconName>> = {
  specificity: 'swords',
  playground: 'mouse-pointer-click',
  'stylesheet-audit': 'scan-search',
  'accessible-name': 'tag',
};

export function toolNavIcon(slug: string, category: ToolCategory): IconName {
  return TOOL_NAV_ICONS[slug] ?? CATEGORY_ICONS[category];
}
