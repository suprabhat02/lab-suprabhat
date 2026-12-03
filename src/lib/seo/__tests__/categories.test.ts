import { describe, expect, it } from 'vitest';
import { groupByCategory } from '../categories';

const tool = (slug: string, category: string) => ({ slug, data: { category } });

describe('groupByCategory', () => {
  it('keeps first-appearance order for groups and input order inside each group', () => {
    const groups = groupByCategory([
      tool('a', 'CSS'),
      tool('b', 'Accessibility'),
      tool('c', 'CSS'),
      tool('d', 'HTML'),
    ]);
    expect(groups.map((group) => [group.name, group.id, group.tools.map((t) => t.slug)])).toEqual([
      ['CSS', 'category-css', ['a', 'c']],
      ['Accessibility', 'category-accessibility', ['b']],
      ['HTML', 'category-html', ['d']],
    ]);
  });

  it('slugs multi-word names and returns nothing for no tools', () => {
    expect(groupByCategory([tool('a', 'Forms & Inputs')])[0]?.id).toBe('category-forms-inputs');
    expect(groupByCategory([])).toEqual([]);
  });
});
