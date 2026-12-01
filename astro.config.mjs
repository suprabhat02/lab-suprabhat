// @ts-check
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { aboutUpdatedAt, methodologyUpdatedAt } from './src/lib/seo/freshness.mjs';

const site = 'https://lab.suprabhat-dev.com';

// BaseLayout inlines these scripts byte for byte (?raw); each one's hash must be in the CSP.
/** @param {string} file */
function inlineScriptHash(file) {
  const source = readFileSync(new URL(`./src/scripts/${file}`, import.meta.url), 'utf8');
  return /** @type {`sha256-${string}`} */ (`sha256-${createHash('sha256').update(source).digest('base64')}`);
}
const themeScriptHash = inlineScriptHash('theme-inline.js');
const enhanceScriptHash = inlineScriptHash('enhance-inline.js');

/** Map each tool page to its `updatedAt` so the sitemap reflects the `tools` collection. */
function toolLastModified() {
  const dir = new URL('./src/content/tools/', import.meta.url);
  /** @type {Map<string, string>} */
  const map = new Map();
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.md')) continue;
    const text = readFileSync(new URL(file, dir), 'utf8');
    const slug = /^slug:\s*['"]?([\w-]+)/m.exec(text)?.[1];
    const updated = /^updatedAt:\s*['"]?([\d-]+)/m.exec(text)?.[1];
    if (slug && updated) map.set(`${site}/${slug}/`, new Date(updated).toISOString());
  }
  const newest = [...map.values()].sort().at(-1);
  if (!newest) throw new Error('Cannot date the tools index without a tool update date.');
  map.set(`${site}/`, newest);
  map.set(`${site}/tools/`, newest);
  map.set(`${site}/about/`, new Date(aboutUpdatedAt).toISOString());
  map.set(`${site}/methodology/`, new Date(methodologyUpdatedAt).toISOString());
  return map;
}
const lastModified = toolLastModified();

export default defineConfig({
  site,
  trailingSlash: 'always',
  // Lossless whitespace removal; the default 'jsx' mode can join words in prose.
  compressHTML: true,
  build: {
    format: 'directory',
    inlineStylesheets: 'auto',
  },
  devToolbar: { enabled: false },
  // Same-origin assets need no CORS; Vary: Origin makes WebKit refetch preloaded fonts.
  vite: { preview: { cors: false } },
  // Shiki emits inline styles, which the CSP blocks; code samples here are plain.
  markdown: { syntaxHighlight: false },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/404'),
      serialize(item) {
        const updated = lastModified.get(item.url);
        return updated ? { ...item, lastmod: updated } : item;
      },
    }),
  ],
  security: {
    csp: {
      algorithm: 'SHA-256',
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "manifest-src 'self'",
      ],
      scriptDirective: {
        hashes: [themeScriptHash, enhanceScriptHash],
      },
    },
  },
});
