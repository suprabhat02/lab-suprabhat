import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const publicDir = new URL('../public/', import.meta.url);
await mkdir(new URL('icons/', publicDir), { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ colorScheme: 'dark', deviceScaleFactor: 1 });
  for (const [file, size, fullBleed] of [
    ['icons/icon-192.png', 192, false],
    ['icons/icon-512.png', 512, false],
    ['icons/maskable-512.png', 512, true],
    ['apple-touch-icon.png', 180, true],
  ]) {
    await page.setViewportSize({ width: size, height: size });
    await page.goto(new URL('favicon.svg', publicDir).href);
    if (fullBleed) {
      // Remove the tile edge; leave the glyph well inside the circular mask.
      await page.locator('svg').evaluate((svg) => {
        const tile = svg.querySelector('rect');
        if (!tile) throw new Error('Missing favicon tile');
        svg.setAttribute('viewBox', '-2 -2 36 36');
        svg.style.background = globalThis.getComputedStyle(tile).fill;
        tile.remove();
      });
    }
    await page.screenshot({ path: fileURLToPath(new URL(file, publicDir)), omitBackground: true });
  }
} finally {
  await browser.close();
}
