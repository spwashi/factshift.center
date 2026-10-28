export type FactshiftSiteName =
  | 'factshift.com'
  | 'factshift.center'
  | 'boon.land'
  | 'bane.land'
  | 'bone.land'
  | 'bonk.land'
  | 'honk.land'
  | 'boof.land'
  | 'lore.land'
  | 'spwashi.com'
  | 'localhost'

export type DimensionName =
  | 'creation'
  | 'entropy'
  | 'structure'
  | 'force'
  | 'signal'
  | 'absorption'
  | 'narrative'

export interface ForceConfig {
  alpha?: number
  alphaTarget?: number
  alphaDecay?: number
  velocityDecay?: number
  centerStrength?: number
  charge?: number
}

export interface SiteConfig {
  site: FactshiftSiteName
  defaultName?: string
  symbol?: string
  action?: string
  dimension?: DimensionName
  dimensionIndex?: number
  accentHue?: number
  defaultForceProfile?: Partial<ForceConfig>
}

// No defaultName: new nodes are named from the names word (node:0, …), as on
// factshift.center, which this host serves in development.
const DEFAULT_SITE_CONFIG: SiteConfig = {
  site: 'localhost',
}

const SITE_CONFIGS: Record<string, SiteConfig> = {
  'factshift.com': {
    site: 'factshift.com',
  },
  // factshift.com's interface is the ground; the center wears it unchanged.
  'factshift.center': {
    site: 'factshift.center',
  },
  'boon.land': {
    site: 'boon.land',
    defaultName: '*',
    symbol: '*',
    action: 'boon',
    dimension: 'creation',
    dimensionIndex: 0,
    accentHue: 160,
    defaultForceProfile: { charge: -50, velocityDecay: 0.3 },
  },
  'bane.land': {
    site: 'bane.land',
    defaultName: '.',
    symbol: '.',
    action: 'bane',
    dimension: 'entropy',
    dimensionIndex: 1,
    accentHue: 0,
    defaultForceProfile: { charge: -80, alphaDecay: 0.01 },
  },
  'bone.land': {
    site: 'bone.land',
    defaultName: '#',
    symbol: '#',
    action: 'bone',
    dimension: 'structure',
    dimensionIndex: 2,
    accentHue: 40,
    defaultForceProfile: { velocityDecay: 0.6, charge: -20 },
  },
  'bonk.land': {
    site: 'bonk.land',
    defaultName: '!',
    symbol: '!',
    action: 'bonk',
    dimension: 'force',
    dimensionIndex: 3,
    accentHue: 280,
    defaultForceProfile: { charge: -200, alphaDecay: 0.005 },
  },
  'honk.land': {
    site: 'honk.land',
    defaultName: '*',
    symbol: '*',
    action: 'honk',
    dimension: 'signal',
    dimensionIndex: 4,
    accentHue: 60,
    defaultForceProfile: { charge: -40, velocityDecay: 0.5 },
  },
  'boof.land': {
    site: 'boof.land',
    defaultName: '_',
    symbol: '_',
    action: 'boof',
    dimension: 'absorption',
    dimensionIndex: 5,
    accentHue: 220,
    defaultForceProfile: { charge: -10, velocityDecay: 0.7 },
  },
  'lore.land': {
    site: 'lore.land',
    defaultName: '~',
    symbol: '~',
    action: 'lore',
    dimension: 'narrative',
    dimensionIndex: 6,
    accentHue: 300,
    defaultForceProfile: { velocityDecay: 0.5, charge: -30 },
  },
  'spwashi.com': {
    site: 'spwashi.com',
    defaultName: 'node',
  },
  localhost: DEFAULT_SITE_CONFIG,
}

export const DIMENSION_NAMES: readonly DimensionName[] = [
  'creation', 'entropy', 'structure', 'force', 'signal', 'absorption', 'narrative',
]

export function getSiteConfig(
  domain: string | null | undefined,
): SiteConfig {
  if (!domain) return DEFAULT_SITE_CONFIG
  return SITE_CONFIGS[domain] ?? DEFAULT_SITE_CONFIG
}

export function getAllDomainConfigs(): SiteConfig[] {
  return Object.values(SITE_CONFIGS).filter(c => c.dimension !== undefined)
}
