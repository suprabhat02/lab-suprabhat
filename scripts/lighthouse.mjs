// Runs Lighthouse against the built site and prints per-route medians.
//
//   npm run build && npm run lighthouse            every page in dist/sitemap-0.xml, 3 runs each
//   npm run lighthouse -- --check --runs=1         CI gate: exit 1 on any shortfall
//
// Options (flags or environment variables):
//   --runs=N            runs per route and preset (LH_RUNS, default 3)
//   --check             fail when Accessibility, Best Practices or SEO is below 100
//   LH_ROUTES=/a/,/b/   only these routes (default: every URL in the built sitemap)
//   LH_PRESETS=mobile   only these presets (default: mobile,desktop)
//   LH_BASE=http://...  audit a server you started yourself instead of `astro preview`
//
// Performance is printed but never fails the check: on shared CI runners it moves with the
// machine, not the code. The three other categories are deterministic for a static page.
//
// Before measuring, one throwaway run per preset loads the first route. The first audit on a
// fresh runner pays for Chrome's and the preview server's cold start, so without it the route
// that sorts first (the home page) scored from 69 to 100 across pull requests that never
// touched it, while every other route held 100.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { sitemapUrls } from '../src/lib/seo/sitemap.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = new URL('../dist/', import.meta.url);
const bin = (name) => fileURLToPath(new URL(`../node_modules/.bin/${name}`, import.meta.url));

const flag = (name) => process.argv.find((arg) => arg === `--${name}` || arg.startsWith(`--${name}=`));
const flagValue = (name) => flag(name)?.split('=')[1];

const runs = Number(flagValue('runs') ?? process.env.LH_RUNS ?? 3);
if (!Number.isInteger(runs) || runs < 1 || runs > 9) throw new Error(`--runs must be 1-9, got ${runs}.`);
const check = Boolean(flag('check'));
const presets = (process.env.LH_PRESETS ?? 'mobile,desktop').split(',').filter(Boolean);
for (const preset of presets) {
  if (preset !== 'mobile' && preset !== 'desktop') throw new Error(`Unknown preset "${preset}".`);
}
const GATED = ['accessibility', 'best-practices', 'seo'];
const CATEGORIES = ['performance', ...GATED];

function routesFromSitemap() {
  let files;
  try {
    files = readdirSync(dist).filter((file) => /^sitemap-\d+\.xml$/.test(file));
  } catch {
    throw new Error('No dist/ folder. Run `npm run build` first.');
  }
  const routes = files
    .flatMap((file) => sitemapUrls(readFileSync(new URL(file, dist), 'utf8')))
    .map((url) => new URL(url).pathname)
    .sort();
  if (!routes.length) throw new Error('The built sitemap lists no pages.');
  return routes;
}

const routes = process.env.LH_ROUTES?.split(',').filter(Boolean) ?? routesFromSitemap();
for (const route of routes) {
  if (!route.startsWith('/')) throw new Error(`Route "${route}" must start with "/".`);
}

async function waitFor(url, timeoutMs = 30_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // The server isn't listening yet.
    }
    await sleep(250);
  }
  throw new Error(`${url} did not respond within ${timeoutMs / 1000}s.`);
}

let server;
let base = process.env.LH_BASE;
if (!base) {
  const port = 4330;
  base = `http://localhost:${port}`;
  server = spawn(bin('astro'), ['preview', '--port', String(port)], { cwd: root, stdio: 'ignore' });
  server.on('exit', (code) => {
    if (code) console.error(`astro preview exited with code ${code}.`);
  });
}
const stop = () => server?.kill();
process.on('exit', stop);
process.on('SIGINT', () => process.exit(130));

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const work = fileURLToPath(new URL('../.lighthouse/', import.meta.url));
mkdirSync(work, { recursive: true });
const out = `${work}run.json`;
const failures = [];
let lastReport;

const ms = (value) => `${Math.round(value)}ms`;
const itemsOf = (report, id) => report.audits[id]?.details?.items ?? [];

/**
 * The few facts that explain a low Performance score, from the last run of a route: main-thread
 * time by kind of work, the longest tasks and their scripts, and animations the compositor can't
 * run. Each line is one fact, so a CI log answers "why" without the HTML report.
 */
function explainPerformance(report) {
  const lines = [];
  const work = itemsOf(report, 'mainthread-work-breakdown')
    .toSorted((a, b) => b.duration - a.duration)
    .slice(0, 4)
    .map((item) => `${item.groupLabel ?? item.group} ${ms(item.duration)}`);
  if (work.length) lines.push(`main thread: ${work.join(', ')}`);
  const tasks = itemsOf(report, 'long-tasks')
    .toSorted((a, b) => b.duration - a.duration)
    .slice(0, 3)
    .map((item) => `${ms(item.duration)} at ${ms(item.startTime)} (${item.url || 'no script'})`);
  if (tasks.length) lines.push(`longest tasks: ${tasks.join('; ')}`);
  const animations = itemsOf(report, 'non-composited-animations').flatMap((item) =>
    (item.subItems?.items ?? []).map(
      (sub) =>
        `${sub.animation ?? 'animation'} on ${item.node?.selector ?? 'an element'}: ${sub.failureReason}`,
    ),
  );
  if (animations.length) lines.push(`not composited: ${animations.slice(0, 5).join('; ')}`);
  return lines;
}

/** One Lighthouse run of `route` with `preset`, written to `out`. */
function audit(route, preset) {
  execFileSync(
    bin('lighthouse'),
    [
      `${base}${route}`,
      '--quiet',
      '--chrome-flags=--headless=new',
      '--output=json',
      `--output-path=${out}`,
      ...(preset === 'desktop' ? ['--preset=desktop'] : []),
    ],
    { stdio: 'ignore' },
  );
}

try {
  await waitFor(base);
  for (const preset of presets) {
    audit(routes[0], preset); // Warm-up: its result is discarded.
    for (const route of routes) {
      const scores = Object.fromEntries(CATEGORIES.map((key) => [key, []]));
      const metrics = { lcp: [], cls: [], tbt: [] };
      for (let i = 0; i < runs; i++) {
        audit(route, preset);
        const report = JSON.parse(readFileSync(out, 'utf8'));
        lastReport = report;
        if (report.runtimeError) throw new Error(`${route}: ${report.runtimeError.message}`);
        for (const key of CATEGORIES) scores[key].push(Math.round(report.categories[key].score * 100));
        metrics.lcp.push(report.audits['largest-contentful-paint'].numericValue);
        metrics.cls.push(report.audits['cumulative-layout-shift'].numericValue);
        metrics.tbt.push(report.audits['total-blocking-time'].numericValue);
      }
      const m = Object.fromEntries(CATEGORIES.map((key) => [key, median(scores[key])]));
      console.log(
        `${preset.padEnd(8)} ${route.padEnd(20)} perf ${m.performance}  a11y ${m.accessibility}  bp ${m['best-practices']}  seo ${m.seo}  ` +
          `LCP ${Math.round(median(metrics.lcp))}ms  CLS ${median(metrics.cls).toFixed(3)}  TBT ${Math.round(median(metrics.tbt))}ms` +
          (runs > 1 ? `  (perf runs: ${scores.performance.join(', ')})` : ''),
      );
      for (const key of GATED) {
        if (m[key] < 100) failures.push(`${preset} ${route}: ${key} ${m[key]}`);
      }
      // A Performance score is reported, not gated, so print why it dropped: the log is all CI keeps.
      if (m.performance < 100) for (const line of explainPerformance(lastReport)) console.log(`    ${line}`);
    }
  }
} finally {
  stop();
  rmSync(out, { force: true });
}

if (check && failures.length) {
  console.error(`\nLighthouse check failed:\n${failures.map((line) => `  ${line}`).join('\n')}`);
  process.exit(1);
}
if (check)
  console.log('\nLighthouse check passed: Accessibility, Best Practices and SEO are 100 on every route.');
