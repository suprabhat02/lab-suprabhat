import { describe, expect, it } from 'vitest';
import { EXAMPLES } from '../examples';
import { analyze } from '../model';
import { encodeState, SHARE_VERSION } from '../share';

const run = (id: string) => {
  const example = EXAMPLES.find((e) => e.id === id);
  if (!example) throw new Error(id);
  const result = analyze(example.input);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};
const codes = (id: string) => run(id).findings.map((f) => f.code);

describe('popover wiring examples', () => {
  it('flags the misspelled target', () => expect(codes('typo-target')).toContain('missing-target'));

  it('wires the dialog both ways without errors', () => {
    const model = run('modal-dialog');
    expect(model.rows.map((row) => row.effect)).toEqual(['show-modal', 'close']);
    expect(model.findings.filter((f) => f.severity === 'error')).toEqual([]);
  });

  it('describes the manual popover as not light dismissed', () => {
    const model = run('manual-popover');
    expect(model.targets.map((t) => t.mode)).toEqual(['manual']);
  });

  it('flags the popover with no opener', () => expect(codes('orphan-popover')).toContain('no-opener'));

  it('every example fits in a share link', () => {
    for (const example of EXAMPLES)
      expect(encodeState({ v: SHARE_VERSION, html: example.input }).ok).toBe(true);
  });
});
