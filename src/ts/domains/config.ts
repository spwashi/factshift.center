export type FactshiftSiteName =
  | 'factshift.com'
  | 'factshift.center'
  | 'attention.productions'
  | 'mutex.buzz'
  | 'tealstripesvibes.com'
  | 'spw.quest'
  | 'wap.mom'
  | 'texture.website'
  | 'autonomous.feedback'
  | 'smut.today'
  | 'boon.land'
  | 'bane.land'
  | 'bone.land'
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
  accentColor?: string
  defaultForceProfile?: Partial<ForceConfig>
}

// No defaultName: new nodes are named from the names word (node:0, …), as on
// factshift.center, which this host serves in development.
const DEFAULT_SITE_CONFIG: SiteConfig = {
  site: 'localhost',
}

/**
 * Domain configs aligned with spwashi.com/workers/lib/set-ring.js hues and the
 * 7-dimensional physics ground so every peer host configures the canvas cleanly.
 */
const SITE_CONFIGS: Record<string, SiteConfig> = {
  'factshift.com': {
    site: 'factshift.com',
    symbol: '{}',
    dimension: 'structure',
    dimensionIndex: 2,
    accentHue: 276,
    accentColor: '#e7d7f2',
  },
  // factshift.com's interface is the ground; the center keeps lilac from the ring set.
  'factshift.center': {
    site: 'factshift.center',
    symbol: '{}',
    action: 'factor',
    dimension: 'structure',
    dimensionIndex: 2,
    accentHue: 276,
    accentColor: '#e7d7f2',
  },
  'attention.productions': {
    site: 'attention.productions',
    symbol: '!',
    action: 'frame',
    dimension: 'signal',
    dimensionIndex: 4,
    accentHue: 73,
    accentColor: '#c8ff00',
    defaultForceProfile: { velocityDecay: 0.45, alphaDecay: 0.04 },
  },
  'mutex.buzz': {
    site: 'mutex.buzz',
    symbol: '=',
    action: 'lock',
    dimension: 'force',
    dimensionIndex: 3,
    accentHue: 42,
    accentColor: '#ffc53d',
    defaultForceProfile: { velocityDecay: 0.62, charge: -25 },
  },
  'tealstripesvibes.com': {
    site: 'tealstripesvibes.com',
    symbol: '~',
    action: 'vibe',
    dimension: 'creation',
    dimensionIndex: 0,
    accentHue: 173,
    accentColor: '#14b8a6',
    defaultForceProfile: { velocityDecay: 0.38, charge: -42 },
  },
  'spw.quest': {
    site: 'spw.quest',
    symbol: '?',
    action: 'pivot',
    dimension: 'narrative',
    dimensionIndex: 6,
    accentHue: 204,
    accentColor: '#9ad7ff',
    defaultForceProfile: { velocityDecay: 0.52, charge: -35 },
  },
  'wap.mom': {
    site: 'wap.mom',
    symbol: '.',
    action: 'record',
    dimension: 'absorption',
    dimensionIndex: 5,
    accentHue: 41,
    accentColor: '#f4efe4',
    defaultForceProfile: { velocityDecay: 0.58, centerStrength: 0.08 },
  },
  'texture.website': {
    site: 'texture.website',
    symbol: '^',
    action: 'grain',
    dimension: 'structure',
    dimensionIndex: 2,
    accentHue: 30,
    accentColor: '#d9b38c',
    defaultForceProfile: { velocityDecay: 0.55, charge: -36 },
  },
  'autonomous.feedback': {
    site: 'autonomous.feedback',
    symbol: '$',
    action: 'sensor',
    dimension: 'signal',
    dimensionIndex: 4,
    accentHue: 196,
    accentColor: '#7dd3fc',
  },
  'smut.today': {
    site: 'smut.today',
    symbol: '@',
    action: 'scene',
    dimension: 'force',
    dimensionIndex: 3,
    accentHue: 344,
    accentColor: '#fb7185',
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
    symbol: '#>',
    dimension: 'structure',
    dimensionIndex: 2,
    accentHue: 176,
    accentColor: '#0bb1a9',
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
  const normalized = domain
    .trim()
    .toLowerCase()
    .replace(/^www\./, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
  return SITE_CONFIGS[normalized] ?? DEFAULT_SITE_CONFIG
}

export function getAllDomainConfigs(): SiteConfig[] {
  return Object.values(SITE_CONFIGS).filter(c => c.dimension !== undefined)
}
