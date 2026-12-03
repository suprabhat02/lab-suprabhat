import { readFileSync, readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { parseFrontmatter } from 'astro/markdown';
import { z } from 'astro/zod';
import { toolMetadata } from '../../src/lib/seo/metadata';
import { aboutUpdatedAt, methodologyUpdatedAt } from '../../src/lib/seo/freshness.mjs';

const PERSON_ID = 'https://suprabhat-dev.com/#person';

test('advertises the brand icon family and serves every manifest icon', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/favicon.svg');
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', '/apple-touch-icon.png');
  const paths = await page
    .locator('.brand-mark')
    .first()
    .locator('path')
    .evaluateAll((els) => els.map((el) => el.getAttribute('d')));
  const response = await request.get('/manifest.webmanifest');
  expect(response.status()).toBe(200);
  const manifest = (await response.json()) as { icons: { src: string }[] };
  for (const src of [...manifest.icons.map((icon) => icon.src), '/apple-touch-icon.png']) {
    expect((await request.get(src)).status(), src).toBe(200);
  }
  await page.goto('/favicon.svg');
  expect(await page.locator('svg path').evaluateAll((els) => els.map((el) => el.getAttribute('d')))).toEqual(
    paths,
  );
});
const REPORT_URL = 'https://github.com/suprabhat02/lab-suprabhat/issues/new?template=wrong-result.yml';
const ROUTES = [
  '/',
  '/specificity/',
  '/playground/',
  '/accessible-name/',
  '/focus-order/',
  '/popover-wiring/',
  '/stylesheet-audit/',
  '/about/',
  '/tools/',
  '/methodology/',
] as const;
const toolsDirectory = new URL('../../src/content/tools/', import.meta.url);
const entryMetadata = toolMetadata.extend({
  navLabel: z.string(),
  category: z.string(),
  status: z.string(),
  related: z.array(z.string()),
  order: z.number(),
});
const tools = readdirSync(toolsDirectory)
  .filter((file) => file.endsWith('.md'))
  .map((file) => {
    const source = readFileSync(new URL(file, toolsDirectory), 'utf8');
    const entry = entryMetadata.parse(parseFrontmatter(source).frontmatter);
    return {
      ...entry,
      id: file.slice(0, -3),
      updatedAt: entry.updatedAt.toISOString().slice(0, 10),
    };
  })
  .sort((a, b) => a.order - b.order);

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = Record<string, Json>;

const isObj = (value: Json): value is Obj =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Every object anywhere in the JSON-LD, with the key it sits under. */
function walk(value: Json, key: string | null, out: { key: string | null; node: Obj }[] = []) {
  if (Array.isArray(value)) for (const item of value) walk(item, key, out);
  else if (isObj(value)) {
    out.push({ key, node: value });
    for (const [k, v] of Object.entries(value)) walk(v, k, out);
  }
  return out;
}

async function jsonLd(page: Page): Promise<Json[]> {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(blocks.length).toBeGreaterThan(0);
  return blocks.map((text) => JSON.parse(text) as Json);
}

for (const route of ROUTES) {
  test.describe(`structured data on ${route}`, () => {
    test('parses, declares the Person once and refers to it by @id', async ({ page }) => {
      await page.goto(route);
      const all = (await jsonLd(page)).flatMap((doc) => walk(doc, null));

      const people = all.filter(({ node }) => node['@type'] === 'Person');
      expect(people.map(({ node }) => node['@id'])).toEqual([PERSON_ID]);
      expect(
        all.filter(({ node }) => node['@id'] === PERSON_ID && Object.keys(node).length > 1),
      ).toHaveLength(1);

      const ids = all.filter(({ node }) => Object.keys(node).length > 1 && typeof node['@id'] === 'string');
      const unique = new Set(ids.map(({ node }) => node['@id']));
      expect(unique.size).toBe(ids.length);
      for (const { node } of all.filter(({ node }) => '@id' in node))
        expect(unique.has(node['@id'])).toBe(true);
      const crumbs = all.filter(({ node }) => node['@type'] === 'BreadcrumbList');
      expect(crumbs).toHaveLength(route === '/' ? 0 : 1);
      if (route !== '/')
        expect(crumbs[0]?.node['@id']).toBe(`https://lab.suprabhat-dev.com${route}#breadcrumb`);
      if (route === '/about/' || route === '/methodology/') {
        expect(all.map(({ node }) => node['@type'])).toContain(
          route === '/about/' ? 'AboutPage' : 'TechArticle',
        );
      }

      const credits = all.filter(({ key }) => key === 'author' || key === 'publisher');
      expect(credits.length).toBeGreaterThan(0);
      for (const { node } of credits) expect(node).toEqual({ '@id': PERSON_ID });
    });

    test('has keyword metadata, crawl directives and a 148 to 160 character description', async ({
      page,
    }) => {
      await page.goto(route);
      const title = await page.title();
      const description = (await page.locator('meta[name="description"]').getAttribute('content')) ?? '';
      expect(title.length).toBeGreaterThanOrEqual(50);
      expect(title.length).toBeLessThanOrEqual(60);
      expect(description.length).toBeGreaterThanOrEqual(148);
      expect(description.length).toBeLessThanOrEqual(160);
      const named = {
        '/': ["Free CSS and Accessibility Tools | Suprabhat's Lab", 'Frontend tools that explain themselves'],
        '/playground/': ['CSS Selector Analyzer: Specificity Breakdown Playground', 'CSS selector analyzer'],
        '/stylesheet-audit/': [
          'CSS Stylesheet Audit: Specificity Graph, Layers & Findings',
          'CSS stylesheet audit: see the shape of your CSS',
        ],
        '/focus-order/': [
          'Focus Order Checker: See the Tab Order of Your HTML',
          'Focus order checker: where does Tab go next?',
        ],
        '/specificity/': [
          'CSS Specificity Calculator: Compare Selectors and Rules',
          'CSS specificity calculator: which selector wins?',
        ],
        '/accessible-name/': [
          'Accessible Name Calculator: what screen readers announce',
          'Accessible name calculator: which label wins?',
        ],
        '/popover-wiring/': [
          'Popover Checker: Map Invokers, Popovers and Dialogs',
          'Popover checker: which button opens what?',
        ],
        '/about/': ["About Suprabhat's Lab: Free, Private Frontend Tools", 'Web for all, all for web.'],
        '/methodology/': [
          "How the Tools Are Tested: Methodology | Suprabhat's Lab",
          'How the tools are checked',
        ],
        '/tools/': [
          "All tools: CSS and accessibility checkers | Suprabhat's Lab",
          'Free CSS and accessibility tools',
        ],
      } satisfies Record<(typeof ROUTES)[number], [string, string]>;
      expect(title).toBe(named[route][0]);
      await expect(page.locator('h1')).toHaveText(named[route][1], { useInnerText: true });
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        'content',
        'index, follow, max-image-preview:large',
      );
      await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'en_US');
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', title);
      await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', description);
    });
  });
}

test('404 stays noindex without a canonical', async ({ page }) => {
  await page.goto('/404.html');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
});

test('curated explainer fragments land on answer-first questions', async ({ page, request }) => {
  const index = await (await request.get('/llms.txt')).text();
  for (const route of [
    '/accessible-name/',
    '/focus-order/',
    '/stylesheet-audit/',
    '/playground/',
    '/popover-wiring/',
  ]) {
    await page.goto(route);
    const answers = await page.locator('.section-explainer .split-body h3').evaluateAll((headings) =>
      headings.map((heading) => ({
        id: heading.id,
        question: heading.textContent.trim(),
        first: heading.nextElementSibling?.tagName,
        words: heading.nextElementSibling?.textContent.trim().split(/\s+/).length,
      })),
    );
    expect(answers.length).toBeGreaterThanOrEqual(3);
    for (const answer of answers) {
      expect(answer.id).toBeTruthy();
      expect(answer.question).toMatch(/\?$/);
      expect(answer.first).toBe('P');
      expect(answer.words).toBeGreaterThanOrEqual(40);
      expect(answer.words).toBeLessThanOrEqual(60);
    }
    if (route !== '/playground/') {
      const hrefs = [
        ...index.matchAll(/\]\(https:\/\/lab\.suprabhat-dev\.com(\/[\w-]+\/)#([\w-]+)\)/g),
      ].filter((match) => match[1] === route);
      expect(hrefs.length).toBeGreaterThanOrEqual(3);
      for (const match of hrefs) await expect(page.locator(`[id="${match[2]}"]`)).toHaveCount(1);
    }
  }
});

test('llms.txt lists every explainer question of every tool, and nothing else', async ({ page, request }) => {
  const index = await (await request.get('/llms.txt')).text();
  for (const tool of tools) {
    await page.goto(`/${tool.slug}/`);
    const ids = await page
      .locator('.section-explainer :is(h2, h3)[id]:not(.section-title)')
      .evaluateAll((nodes) => nodes.map((node) => node.id));
    const listed = [...index.matchAll(/\]\(https:\/\/lab\.suprabhat-dev\.com\/([\w-]+)\/#([\w-]+)\)/g)]
      .filter((match) => match[1] === tool.slug)
      .map((match) => match[2]);
    expect(listed, tool.slug).toEqual(ids);
  }
});

test('home and tools index list every tool, in collection order, under one Person', async ({ page }) => {
  const expected = tools.map((tool, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: tool.title,
    url: `https://lab.suprabhat-dev.com/${tool.slug}/`,
  }));
  const people: Json[] = [];
  for (const [route, type] of [
    ['/', 'WebPage'],
    ['/tools/', 'CollectionPage'],
  ] as const) {
    await page.goto(route);
    const nodes = (await jsonLd(page)).flatMap((doc) => walk(doc, null)).map(({ node }) => node);
    const declared = nodes.filter((node) => node['@type'] && node['@id']).map((node) => node['@id']);
    expect(declared.length, route).toBeGreaterThan(0);
    expect(new Set(declared).size, route).toBe(declared.length);
    const owner = nodes.find((node) => node['@type'] === type);
    const list = owner?.['mainEntity'] as Obj | undefined;
    expect(list?.['@type'], route).toBe('ItemList');
    expect(list?.['numberOfItems'], route).toBe(tools.length);
    expect(list?.['itemListElement'], route).toEqual(expected);
    people.push(nodes.find((node) => node['@type'] === 'Person') ?? null);
  }
  const newest = tools
    .map((tool) => tool.updatedAt)
    .sort()
    .at(-1);
  await page.goto('/');
  const home = (await jsonLd(page)).flatMap((doc) => walk(doc, null)).map(({ node }) => node);
  expect(home.find((node) => node['@type'] === 'WebPage')?.['dateModified']).toBe(newest);
  await page.goto(`/${tools[0]?.slug}/`);
  const tool = (await jsonLd(page)).flatMap((doc) => walk(doc, null)).map(({ node }) => node);
  people.push(tool.find((node) => node['@type'] === 'Person') ?? null);
  expect(people[0]).toMatchObject({ jobTitle: 'Senior Front-End Engineer' });
  for (const person of people) expect(person).toEqual(people[0]);
});

test('sitemap lastmod values come from the content dates', async ({ request }) => {
  const xml = await (await request.get('/sitemap-0.xml')).text();
  const lastmod = new Map<string, string>();
  for (const [, loc = '', date = ''] of xml.matchAll(
    /<url><loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g,
  )) {
    lastmod.set(loc, date.slice(0, 10));
  }
  // Every URL carries a date: no entry falls back to an undated <url>.
  expect(lastmod.size).toBe(xml.match(/<url>/g)?.length);
  const site = 'https://lab.suprabhat-dev.com';
  for (const tool of tools) expect(lastmod.get(`${site}/${tool.slug}/`), tool.slug).toBe(tool.updatedAt);
  const newest = tools
    .map((tool) => tool.updatedAt)
    .sort()
    .at(-1);
  expect(lastmod.get(`${site}/`)).toBe(newest);
  expect(lastmod.get(`${site}/tools/`)).toBe(newest);
  expect(lastmod.get(`${site}/about/`)).toBe(aboutUpdatedAt);
  expect(lastmod.get(`${site}/methodology/`)).toBe(methodologyUpdatedAt);
  expect(xml).not.toContain('/404');
});

test('every indexable page links a Markdown twin that starts with its h1', async ({ page, request }) => {
  const xml = await (await request.get('/sitemap-0.xml')).text();
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc = '']) => new URL(loc).pathname);
  expect(paths.length).toBeGreaterThan(0);
  for (const path of paths) {
    await page.goto(path);
    const twin = `${path}index.html.md`;
    await expect(page.locator('link[rel="alternate"][type="text/markdown"]')).toHaveAttribute('href', twin);
    const heading = (await page.locator('h1').innerText()).replace(/\s+/g, ' ').trim();
    const response = await request.get(twin);
    expect(response.ok(), twin).toBe(true);
    expect((await response.text()).split('\n')[0], twin).toBe(`# ${heading}`);
  }
  await page.goto('/404.html');
  await expect(page.locator('link[rel="alternate"][type="text/markdown"]')).toHaveCount(0);
});

test('/specificity/ declares the tool under its canonical @id', async ({ page }) => {
  await page.goto('/specificity/');
  const nodes = (await jsonLd(page)).flatMap((doc) => walk(doc, null)).map(({ node }) => node);
  const app = nodes.find((n) => n['@type'] === 'WebApplication');
  expect(app?.['@id']).toBe('https://lab.suprabhat-dev.com/specificity/#app');
  expect(app?.['author']).toEqual({ '@id': PERSON_ID });
  expect(app?.['offers']).toMatchObject({ price: 0, priceCurrency: 'USD' });
  expect(nodes.some((n) => n['@type'] === 'BreadcrumbList')).toBe(true);
});

test('navigation, home cards and llms tool entries match the collection in order', async ({
  page,
  request,
}) => {
  await page.goto('/');
  const hrefs = tools.map((tool) => `/${tool.slug}/`);
  // Grouped by category in the sheet (groups and tools in collection order), then the lab's own pages.
  const grouped = [...new Set(tools.map((tool) => tool.category))].flatMap((category) =>
    tools.filter((tool) => tool.category === category),
  );
  await expect(page.locator('.site-nav a')).toHaveText([
    ...grouped.map((tool) => tool.navLabel),
    'All tools',
    'Methodology',
    'About',
  ]);
  expect(
    await page.locator('.site-nav a').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href'))),
  ).toEqual([...grouped.map((tool) => `/${tool.slug}/`), '/tools/', '/methodology/', '/about/']);
  await expect(page.locator('.tool-list .tool-title a')).toHaveText(tools.map((tool) => tool.title));
  expect(
    await page
      .locator('.tool-list .tool-title a')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href'))),
  ).toEqual(hrefs);
  const response = await request.get('/llms.txt');
  expect(response.ok()).toBe(true);
  const section = (await response.text()).replace(/\r\n/g, '\n').split('## Tools\n')[1]?.split('\n## ')[0];
  expect(section?.trim().split('\n')).toEqual(
    tools.map((tool) => `- [${tool.title}](https://lab.suprabhat-dev.com/${tool.slug}/): ${tool.summary}`),
  );
});

for (const tool of tools) {
  test(`${tool.slug} shares collection breadcrumbs, metadata and related tools`, async ({ page }) => {
    await page.goto(`/${tool.slug}/`);
    await expect(page.locator('.breadcrumbs [aria-current="page"]')).toHaveText(tool.title);
    const related = tools.filter((candidate) => tool.related.includes(candidate.id));
    await expect(page.locator('aside[aria-labelledby="related-title"] a')).toHaveText(
      related.map((entry) => entry.title),
    );
    expect(
      await page
        .locator('.related-tools a')
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href'))),
    ).toEqual(related.map((entry) => `/${entry.slug}/`));
    const nodes = (await jsonLd(page)).flatMap((doc) => walk(doc, null)).map(({ node }) => node);
    const app = nodes.find((node) => node['@type'] === 'WebApplication');
    expect(app).toMatchObject({
      name: tool.title,
      description: tool.summary,
      operatingSystem: 'Any',
      isAccessibleForFree: true,
    });
    expect(app).not.toHaveProperty('aggregateRating');
    expect(app).not.toHaveProperty('review');
    const url = `https://lab.suprabhat-dev.com/${tool.slug}/`;
    expect(app).toMatchObject({
      mainEntityOfPage: { '@id': `${url}#webpage` },
      license: 'https://opensource.org/licenses/MIT',
      hasPart: {
        '@type': 'SoftwareSourceCode',
        codeRepository: 'https://github.com/suprabhat02/lab-suprabhat',
      },
    });
    expect(nodes.find((node) => node['@type'] === 'WebPage')).toMatchObject({
      mainEntity: { '@id': `${url}#app` },
      breadcrumb: { '@id': `${url}#breadcrumb` },
      primaryImageOfPage: { width: 1200, height: 630 },
    });
    expect(nodes.find((node) => node['@type'] === 'TechArticle')).toMatchObject({
      headline: tool.explainerTitle,
      citation: tool.citations,
      about: { '@type': 'DefinedTerm', name: tool.term },
    });
    await expect(page.locator('.section-explainer h2').first()).toHaveText(tool.explainerTitle);
    await expect(page.locator('.tool-trust time')).toHaveAttribute('datetime', tool.updatedAt);
    const breadcrumb = nodes.find((node) => node['@type'] === 'BreadcrumbList');
    expect(breadcrumb?.['itemListElement']).toMatchObject([
      { name: 'Home', position: 1 },
      { name: 'Tools', position: 2 },
      { name: tool.title, position: 3 },
    ]);
    await expect(page.locator('.tool-trust a[href="/about/"]')).toHaveText('Suprabhat Kumar');
    await expect(page.locator('.tool-trust a', { hasText: 'How this tool is checked' })).toHaveAttribute(
      'href',
      `/methodology/#${tool.slug}`,
    );
    await expect(page.locator('.tool-trust a', { hasText: 'Report a wrong result' })).toHaveAttribute(
      'href',
      REPORT_URL,
    );
    for (const nav of await page.locator('nav').all()) {
      await expect(nav).toHaveAttribute('aria-label', /.+/);
    }
  });
}

test('serves the IndexNow key file at the site root', async ({ request }) => {
  const keyFiles = readdirSync(new URL('../../public/', import.meta.url)).filter((f) =>
    /^[0-9a-f]{32}\.txt$/.test(f),
  );
  expect(keyFiles).toHaveLength(1);
  const file = keyFiles[0] ?? '';
  const response = await request.get(`/${file}`);
  expect(response.status()).toBe(200);
  expect(await response.text()).toBe(file.replace('.txt', ''));
});

test('every tool appears on /tools/, in the sitemap and in llms.txt', async ({ page, request }) => {
  await page.goto('/tools/');
  await expect(page.locator('h1')).toHaveText('Free CSS and accessibility tools');
  const categories = [...new Set(tools.map((tool) => tool.category))];
  await expect(page.locator('main h2')).toHaveText(categories);
  for (const category of categories) {
    const section = page.locator('main section', {
      has: page.getByRole('heading', { level: 2, name: category, exact: true }),
    });
    const inCategory = tools.filter((tool) => tool.category === category);
    await expect(section.locator('.tool-title a')).toHaveText(inCategory.map((tool) => tool.title));
    for (const [index, tool] of inCategory.entries()) {
      const card = section.locator('.tool-item').nth(index);
      await expect(card.locator('.tool-title a')).toHaveAttribute('href', `/${tool.slug}/`);
      await expect(card).toContainText(tool.summary);
      await expect(card.locator('.tool-status')).toHaveText(tool.status === 'live' ? 'Live' : 'In progress');
      await expect(card.locator('time')).toHaveAttribute('datetime', tool.updatedAt);
    }
  }

  const index = await (await request.get('/sitemap-index.xml')).text();
  const sitemaps = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    (match) => new URL(match[1] ?? '').pathname,
  );
  expect(sitemaps.length).toBeGreaterThan(0);
  const urls = (await Promise.all(sitemaps.map(async (path) => (await request.get(path)).text()))).flatMap(
    (xml) => [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => match[0]),
  );
  const locations = urls.map((url) => /<loc>([^<]+)<\/loc>/.exec(url)?.[1]);
  expect(locations).toEqual(
    expect.arrayContaining(ROUTES.map((path) => `https://lab.suprabhat-dev.com${path}`)),
  );
  for (const url of urls) {
    expect(url).not.toContain('/404');
    expect(url).toMatch(/<lastmod>\d{4}-\d{2}-\d{2}(?:T[^<]+)?<\/lastmod>/);
  }
  const full = await request.get('/llms-full.txt');
  expect(full.ok()).toBe(true);
  const text = await full.text();
  for (const tool of tools) expect(text).toContain(tool.title);
  const llms = await (await request.get('/llms.txt')).text();
  for (const path of [...tools.map((tool) => `/${tool.slug}/`), '/tools/', '/methodology/']) {
    expect(locations, path).toContain(`https://lab.suprabhat-dev.com${path}`);
    expect(llms, path).toContain(`](https://lab.suprabhat-dev.com${path})`);
  }
});

test('methodology covers every live tool with versions from the lockfile', async ({ page }) => {
  await page.goto('/methodology/');
  for (const tool of tools.filter((entry) => entry.status === 'live')) {
    const section = page.locator(`.split-block:has(h2#${tool.slug})`);
    await expect(section.getByRole('heading', { level: 3 })).toHaveText([
      'How it is checked',
      'Known limits',
    ]);
    await expect(section.locator('li')).not.toHaveCount(0);
  }
  await expect(page.locator('a[href="/about/"]', { hasText: 'Suprabhat Kumar' })).toBeVisible();
  await expect(page.locator(`.split-block:has(#report) p a[href="${REPORT_URL}"]`)).toBeVisible();
  const lock = JSON.parse(readFileSync(new URL('../../package-lock.json', import.meta.url), 'utf8')) as {
    packages: Record<string, { version: string }>;
  };
  const rows = page.getByRole('region', { name: 'Tested package versions' }).locator('tbody tr');
  await expect(rows).not.toHaveCount(0);
  for (const row of await rows.all()) {
    const name = (await row.locator('th').textContent())?.trim() ?? '';
    await expect(row.locator('td').first()).toHaveText(
      lock.packages[`node_modules/${name}`]?.version ?? 'missing',
    );
  }
});

test('the wrong-result issue form lists every tool in order', () => {
  const form = readFileSync(
    new URL('../../.github/ISSUE_TEMPLATE/wrong-result.yml', import.meta.url),
    'utf8',
  );
  const options = /options:\r?\n((?:[ \t]+- .+\r?\n)+)/.exec(form)?.[1];
  if (!options) throw new Error('Missing tool options in wrong-result.yml');
  expect(
    options
      .trim()
      .split(/\r?\n/)
      .map((line) => line.trim().slice(2)),
  ).toEqual(tools.map((tool) => tool.title));
});
