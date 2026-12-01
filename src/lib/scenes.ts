export const SCENE_SLUGS = [
  'specificity',
  'playground',
  'stylesheet-audit',
  'accessible-name',
  'focus-order',
  'popover-wiring',
] as const;

export type SceneSlug = (typeof SCENE_SLUGS)[number];

export function isSceneSlug(slug: string): slug is SceneSlug {
  return (SCENE_SLUGS as readonly string[]).includes(slug);
}

export function sceneFor(slug: string): SceneSlug {
  if (!isSceneSlug(slug)) {
    throw new Error(`No card scene for tool "${slug}". Add one in src/components/scenes/.`);
  }
  return slug;
}
