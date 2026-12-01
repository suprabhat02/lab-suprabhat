// Sitemap lastmod and page dates for the non-tool pages. Bump a value in the same commit that changes
// that page's visible content; tests/e2e/seo.spec.ts checks the sitemap against these.
export const aboutUpdatedAt = '2026-12-01';
export const methodologyUpdatedAt = '2026-12-01';

export const dateFormat = new Intl.DateTimeFormat('en', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
});
