/**
 * The only icons the site may use. Icon.astro maps each name to its per-icon Lucide import and
 * must cover exactly this list, so an unregistered name fails `astro check`. This file holds no
 * component imports, so plain `tsc` never has to resolve Lucide's `.astro` sources.
 */
import type { CollectionEntry } from 'astro:content';

export const ICON_NAMES = [
  'accessibility',
  'arrow-up',
  'arrow-up-right',
  'book-open',
  'braces',
  'cable',
  'check',
  'chevron-right',
  'copy',
  'file-search',
  'flag',
  'flask-conical',
  'hammer',
  'info',
  'list-ordered',
  'layout-grid',
  'link',
  'list-checks',
  'menu',
  'moon',
  'package',
  'plus',
  'shield-check',
  'sun',
  'swords',
  'tag',
  'text-cursor-input',
  'user',
  'x',
] as const;

export type IconName = (typeof ICON_NAMES)[number];

export type ToolCategory = CollectionEntry<'tools'>['data']['category'];

export const CATEGORY_ICONS = {
  CSS: 'braces',
  Accessibility: 'accessibility',
  HTML: 'cable',
} as const satisfies Record<ToolCategory, IconName>;

/**
 * Each tool's own icon, by slug, shared by the navigation sheet and the tool cards so both show the
 * same mark. Each says what the tool does: selectors that fight, a selector being typed, a stylesheet
 * searched, the label that names an element. A tool missing here falls back to its category icon,
 * so a new tool never breaks the build or the menu.
 */
const TOOL_NAV_ICONS: Readonly<Record<string, IconName>> = {
  specificity: 'swords',
  playground: 'text-cursor-input',
  'stylesheet-audit': 'file-search',
  'accessible-name': 'tag',
  'focus-order': 'list-ordered',
};

export function toolNavIcon(slug: string, category: ToolCategory): IconName {
  return TOOL_NAV_ICONS[slug] ?? CATEGORY_ICONS[category];
}
