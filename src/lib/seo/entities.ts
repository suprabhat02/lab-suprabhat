/** The site's shared schema.org entities. The Person mirrors the one published on suprabhat-dev.com. */
import type { ToolMetadata } from './metadata';
import { REPOSITORY_URL } from './links';

export const PERSON_ID = 'https://suprabhat-dev.com/#person';
export const WEBSITE_ID = 'https://lab.suprabhat-dev.com/#website';
const LICENSE = 'https://opensource.org/licenses/MIT';

export interface Person {
  '@type': 'Person';
  '@id': typeof PERSON_ID;
  url: string;
  name: string;
  alternateName: readonly string[];
  jobTitle: string;
  sameAs: readonly string[];
}

/**
 * suprabhat-dev.com is canonical for this Person. This is a deliberate subset of its node: names
 * and title only. Contact, location, employer and portrait stay there, so they can't drift here.
 * Change the portfolio first, then mirror the change.
 */
export function person(): Person {
  return {
    '@type': 'Person',
    '@id': PERSON_ID,
    url: 'https://suprabhat-dev.com/',
    name: 'Suprabhat Kumar',
    alternateName: ['Suprabhat', 'Shubh', 'Suprabhat Karn', 'suprabhat02'],
    jobTitle: 'Senior Front-End Engineer',
    sameAs: [
      'https://x.com/SuprabhatKarn97',
      'https://dev.to/suprabhat02',
      'https://suprabhatkumar.hashnode.dev',
      'https://www.linkedin.com/in/suprabhatkumar/',
      'https://github.com/suprabhat02',
      'https://www.npmjs.com/~suprabhat02',
    ],
  };
}

export const ref = (id: string) => ({ '@id': id });

export function website() {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    name: "Suprabhat's Lab",
    url: 'https://lab.suprabhat-dev.com/',
    description: 'Free, open frontend tools and explainers. No sign-up, no paywall, no tracking.',
    inLanguage: 'en',
    publisher: ref(PERSON_ID),
    author: ref(PERSON_ID),
    license: LICENSE,
  };
}

export function toolNodes(url: string, data: ToolMetadata) {
  const page = `${url}#webpage`;
  const image = new URL(`/og/${data.slug}.png`, url).href;
  const shared = {
    author: ref(PERSON_ID),
    publisher: ref(PERSON_ID),
    inLanguage: 'en',
    datePublished: data.publishedAt.toISOString().slice(0, 10),
    dateModified: data.updatedAt.toISOString().slice(0, 10),
  };
  return [
    {
      '@type': 'WebPage',
      '@id': page,
      url,
      name: data.title,
      ...shared,
      isPartOf: ref(WEBSITE_ID),
      mainEntity: ref(`${url}#app`),
      hasPart: ref(`${url}#explainer`),
      breadcrumb: ref(`${url}#breadcrumb`),
      primaryImageOfPage: { '@type': 'ImageObject', url: image, width: 1200, height: 630 },
    },
    {
      '@type': 'WebApplication',
      '@id': `${url}#app`,
      url,
      name: data.title,
      ...shared,
      mainEntityOfPage: ref(page),
      image,
      license: LICENSE,
      description: data.summary,
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Any',
      browserRequirements: 'Requires a modern browser. Works without JavaScript as a read-only example.',
      isAccessibleForFree: true,
      keywords: data.keywords.join(', '),
      offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
      hasPart: { '@type': 'SoftwareSourceCode', codeRepository: REPOSITORY_URL, license: LICENSE },
    },
    {
      '@type': 'TechArticle',
      '@id': `${url}#explainer`,
      isPartOf: ref(page),
      ...shared,
      headline: data.explainerTitle,
      about: { '@type': 'DefinedTerm', name: data.term, url: data.citations[0] },
      citation: data.citations,
    },
  ];
}

export interface ListedTool {
  title: string;
  slug: string;
}

/** The tools as a schema.org ItemList, in the order given. Items link by URL: `@id` references must
 *  resolve within one page's document, and each tool's `#app` node lives on its own page. */
export function toolItemList(tools: readonly ListedTool[], site: string | URL) {
  return {
    '@type': 'ItemList',
    numberOfItems: tools.length,
    itemListElement: tools.map((tool, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: tool.title,
      url: new URL(`/${tool.slug}/`, site).href,
    })),
  };
}

export interface Crumb {
  name: string;
  path: string;
}

/** One JSON-LD document per page, so `@id` references resolve within it. */
export function graph(
  nodes: readonly Record<string, unknown>[],
  canonical: string,
  crumbs: readonly Crumb[],
) {
  const breadcrumbs =
    crumbs.length < 2
      ? []
      : [
          {
            '@type': 'BreadcrumbList',
            '@id': `${canonical}#breadcrumb`,
            itemListElement: crumbs.map((crumb, index) => ({
              '@type': 'ListItem',
              name: crumb.name,
              position: index + 1,
              item: new URL(crumb.path, canonical).href,
            })),
          },
        ];
  return { '@context': 'https://schema.org', '@graph': [person(), website(), ...nodes, ...breadcrumbs] };
}
