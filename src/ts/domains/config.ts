export type FactshiftSiteName =
  | 'factshift.com'
  | 'boon.land'
  | 'bane.land'
  | 'bone.land'
  | 'bonk.land'
  | 'honk.land'
  | 'boof.land'
  | 'lore.land'
  | 'spwashi.com'
  | 'localhost'

export interface SiteConfig {
  site: FactshiftSiteName
  defaultName?: string
}

const DEFAULT_SITE_CONFIG: SiteConfig = {
  site: 'localhost',
  defaultName: '[ item ]',
}

const SITE_CONFIGS: Record<string, SiteConfig> = {
  'factshift.com': {
    site: 'factshift.com',
  },
  'boon.land': {
    site: 'boon.land',
    defaultName: '*',
  },
  'bane.land': {
    site: 'bane.land',
    defaultName: '.',
  },
  'bone.land': {
    site: 'bone.land',
    defaultName: '#',
  },
  'bonk.land': {
    site: 'bonk.land',
    defaultName: '!',
  },
  'honk.land': {
    site: 'honk.land',
    defaultName: '*',
  },
  'boof.land': {
    site: 'boof.land',
    defaultName: '_',
  },
  'lore.land': {
    site: 'lore.land',
    defaultName: '~',
  },
  'spwashi.com': {
    site: 'spwashi.com',
    defaultName: 'node',
  },
  localhost: DEFAULT_SITE_CONFIG,
}

export function getSiteConfig(
  domain: string | null | undefined,
): SiteConfig {
  if (!domain) return DEFAULT_SITE_CONFIG
  return SITE_CONFIGS[domain] ?? DEFAULT_SITE_CONFIG
}
