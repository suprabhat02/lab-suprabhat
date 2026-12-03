export interface CategoryGroup<T, C extends string = string> {
  name: C;
  /** Stable fragment id, also used by /tools/ (`#category-css`). */
  id: string;
  tools: T[];
}

/**
 * Tools grouped by category, in the order each category's first tool appears, so the `order` field
 * controls both the groups and the tools inside them. Shared by the header sheet and /tools/.
 */
export function groupByCategory<T extends { data: { category: string } }>(
  tools: readonly T[],
): CategoryGroup<T, T['data']['category']>[] {
  type C = T['data']['category'];
  const groups = new Map<C, CategoryGroup<T, C>>();
  for (const tool of tools) {
    const name: C = tool.data.category;
    let group = groups.get(name);
    if (!group) {
      group = { name, id: `category-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, tools: [] };
      groups.set(name, group);
    }
    group.tools.push(tool);
  }
  return [...groups.values()];
}
