import type { Page } from '@playwright/test';

export async function inspectKeyframes(page: Page, allowed: string[], selector?: string) {
  return page.evaluate(({ allowed, selector }) => {
    const root = selector ? document.querySelector(selector) : document;
    if (!root) throw new Error(`Missing animation root: ${selector}`);
    const animations = root instanceof Document ? root.getAnimations() : root.getAnimations({subtree:true});
    const offenders: string[] = [];
    let linked = 0;
    for (const animation of animations) {
      if (!selector && (!animation.timeline || animation.timeline instanceof DocumentTimeline)) continue;
      if (!(animation.effect instanceof KeyframeEffect)) continue;
      linked++;
      for (const frame of animation.effect.getKeyframes()) {
        for (const key of Object.keys(frame)) {
          if (['offset', 'computedOffset', 'easing', 'composite'].includes(key)) continue;
          const prop = key.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`);
          if (!allowed.includes(prop)) offenders.push(`${(animation as CSSAnimation).animationName}: ${prop}`);
        }
      }
    }
    return {offenders, linked};
  }, {allowed, selector});
}
