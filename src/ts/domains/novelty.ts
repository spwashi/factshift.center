// Pure parser and tooling mapper for ecosystem domains entered as novelty
// inputs (bare hosts, marked expressions, or pasted URLs). Stays free of
// runtime value imports so headless Node tests and bundles share one truth.
import type { DimensionName, FactshiftSiteName, ForceConfig } from './config'

export type EnhancementToolMode = 'reflex' | 'color' | 'map' | 'filter' | 'node' | 'query' | 'debug' | 'story' | 'spw'

export interface DomainEnhancementProfile {
  host: FactshiftSiteName
  sigil: string
  ringColor: string
  accentHue: number
  dimension: DimensionName
  recommendedMode: EnhancementToolMode
  unlocks: readonly string[]
  physicsPatch: Partial<ForceConfig>
  defaultLine?: string
  arrangement?: 'ring' | 'row' | 'column' | 'together'
  prefersParticles?: boolean
  defaultEndpoint?: string
}

export interface DomainNoveltyMatch {
  host: FactshiftSiteName
  sourceKind: 'url' | 'line' | 'domain'
  rawInput: string
  profile: DomainEnhancementProfile
  /** Canonical single-line Spw expression ready for `setHeldLine` or anatomy rendering. */
  line: string
  /** Optional multi-line Spw script when the URL or address carried one (`?script=`, `#spw64=`). */
  script?: string
  /** Optional CORS-accessible JSON/Spw URL for live enrichment when active. */
  fetchUrl?: string
  /** Tooling refinements parsed from route/query tokens (e.g. `hush`, `golden`, `matte`). */
  unlocks: string[]
  physicsPatch: Partial<ForceConfig>
  recommendedMode: EnhancementToolMode
  prefersParticles?: boolean
  arrangement?: 'ring' | 'row' | 'column' | 'together'
  summary: string
}

const MARKS_PREFIX = /^[~?!*.^#@&=%$]+/
const VALID_MODES = new Set<EnhancementToolMode>(['reflex', 'color', 'map', 'filter', 'node', 'query', 'debug', 'story', 'spw'])

export const ECOSYSTEM_ENHANCEMENTS: Readonly<Record<string, DomainEnhancementProfile>> = Object.freeze({
  'attention.productions': {
    host: 'attention.productions',
    sigil: '!',
    ringColor: '#c8ff00',
    accentHue: 73,
    dimension: 'signal',
    recommendedMode: 'story',
    unlocks: ['viewfinder-scope', 'thirds-grid', 'ratio-bars', 'dailies-clapper'],
    physicsPatch: { velocityDecay: 0.45, alphaDecay: 0.04 },
  },
  'mutex.buzz': {
    host: 'mutex.buzz',
    sigil: '=',
    ringColor: '#ffc53d',
    accentHue: 42,
    dimension: 'force',
    recommendedMode: 'query',
    unlocks: ['live-lock-schedule', 'turn-counter', 'hold-lock'],
    physicsPatch: { velocityDecay: 0.62, charge: -25 },
    defaultEndpoint: 'https://mutex.buzz/now.json',
  },
  'tealstripesvibes.com': {
    host: 'tealstripesvibes.com',
    sigil: '~',
    ringColor: '#14b8a6',
    accentHue: 173,
    dimension: 'creation',
    recommendedMode: 'color',
    unlocks: ['facet-mask', 'harmonic-palette', 'tuple-live-fetch'],
    physicsPatch: { velocityDecay: 0.4, charge: -42 },
    defaultLine: '~harbor[pramgs]{palette, rhythm, motion}<tealstripesvibes.com>',
    arrangement: 'ring',
    defaultEndpoint: 'https://tealstripesvibes.com/tuple?seed=harbor&mask=pramgs',
  },
  'factshift.center': {
    host: 'factshift.center',
    sigil: '{}',
    ringColor: '#e7d7f2',
    accentHue: 276,
    dimension: 'structure',
    recommendedMode: 'spw',
    unlocks: ['anatomy-slots', 'particle-bonds', 'stage-marks'],
    physicsPatch: { velocityDecay: 0.52, charge: -30 },
    defaultLine: 'factshift.center[manifold]{nodes; regions; links}',
  },
  'spw.quest': {
    host: 'spw.quest',
    sigil: '?',
    ringColor: '#9ad7ff',
    accentHue: 204,
    dimension: 'narrative',
    recommendedMode: 'spw',
    unlocks: ['slot-pivots', 'card-context', 'worked-examples'],
    physicsPatch: { velocityDecay: 0.52, charge: -35 },
    defaultLine: '?spw.quest{guide; pivot; shelf}',
  },
  'wap.mom': {
    host: 'wap.mom',
    sigil: '.',
    ringColor: '#f4efe4',
    accentHue: 41,
    dimension: 'absorption',
    recommendedMode: 'node',
    unlocks: ['periodical-index', 'constant-digits', 'absorption-settle'],
    physicsPatch: { velocityDecay: 0.6, centerStrength: 0.08 },
    defaultLine: '.pi[record]{decimals ~> figure}<wap.mom>',
    defaultEndpoint: 'https://wap.mom/now.json',
  },
  'texture.website': {
    host: 'texture.website',
    sigil: '^',
    ringColor: '#d9b38c',
    accentHue: 30,
    dimension: 'structure',
    recommendedMode: 'color',
    unlocks: ['material-grain', 'surface-classes', 'material-spw-fetch'],
    physicsPatch: { velocityDecay: 0.56, charge: -36 },
    defaultLine: '^vellum[paper]{tooth, translucency, ink}<texture.website>',
    prefersParticles: true,
  },
  'spwashi.com': {
    host: 'spwashi.com',
    sigil: '#>',
    ringColor: '#0bb1a9',
    accentHue: 176,
    dimension: 'structure',
    recommendedMode: 'spw',
    unlocks: ['parser-source-bridge', 'route-specimens'],
    physicsPatch: { velocityDecay: 0.52 },
    defaultLine: '#>spwashi.com{software.art}',
  },
  'autonomous.feedback': {
    host: 'autonomous.feedback',
    sigil: '$',
    ringColor: '#7dd3fc',
    accentHue: 196,
    dimension: 'signal',
    recommendedMode: 'debug',
    unlocks: ['sensor-config-audit', 'well-known-json'],
    physicsPatch: { velocityDecay: 0.55 },
    defaultLine: '$autonomous.feedback{host; config; report}',
  },
  'lore.land': {
    host: 'lore.land',
    sigil: '~',
    ringColor: '#089892',
    accentHue: 300,
    dimension: 'narrative',
    recommendedMode: 'story',
    unlocks: ['narrative-sequence', 'dipole-brace-flow'],
    physicsPatch: { velocityDecay: 0.5, charge: -30 },
    defaultLine: '~lore.land{book; characters; almanac}',
    arrangement: 'row',
    prefersParticles: true,
  },
  'boon.land': {
    host: 'boon.land',
    sigil: '*',
    ringColor: '#0bb1a9',
    accentHue: 160,
    dimension: 'creation',
    recommendedMode: 'reflex',
    unlocks: ['generative-creation', 'emergence-force'],
    physicsPatch: { velocityDecay: 0.3, charge: -50 },
  },
  'bane.land': {
    host: 'bane.land',
    sigil: '.',
    ringColor: '#872424',
    accentHue: 0,
    dimension: 'entropy',
    recommendedMode: 'filter',
    unlocks: ['entropy-prune', 'contrast-edge'],
    physicsPatch: { alphaDecay: 0.01, charge: -80 },
  },
  'bone.land': {
    host: 'bone.land',
    sigil: '#',
    ringColor: '#cccccc',
    accentHue: 40,
    dimension: 'structure',
    recommendedMode: 'node',
    unlocks: ['lattice-structure', 'skeletal-pin'],
    physicsPatch: { velocityDecay: 0.6, charge: -20 },
  },
})

const KNOWN_HOSTS = Object.keys(ECOSYSTEM_ENHANCEMENTS).sort((a, b) => b.length - a.length)

function fromSpw64Safe(hash: string): string | null {
  const clean = hash.replace(/^#?spw64=/, '').split('&focus=', 1)[0].trim()
  if (!/^[A-Za-z0-9_-]+$/.test(clean)) return null
  try {
    const base = clean.replace(/-/g, '+').replace(/_/g, '/')
    const pad = base + '='.repeat((4 - (base.length % 4)) % 4)
    if (typeof atob === 'function') {
      const binary = atob(pad)
      return new TextDecoder().decode(Uint8Array.from(binary, c => c.charCodeAt(0)))
    }
    const nodeBuffer = (globalThis as { Buffer?: { from(s: string, enc: string): Uint8Array } }).Buffer
    return nodeBuffer ? new TextDecoder().decode(nodeBuffer.from(clean, 'base64url')) : null
  } catch {
    return null
  }
}

function tryParseUrl(raw: string): URL | null {
  const trimmed = raw.trim()
  if (!trimmed || /\s/.test(trimmed)) return null
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      return new URL(trimmed)
    } catch {
      return null
    }
  }
  const bare = trimmed.replace(/^www\./i, '')
  const lower = bare.toLowerCase()
  const matched = KNOWN_HOSTS.find(host =>
    lower === host || lower.startsWith(`${host}/`) || lower.startsWith(`${host}?`) || lower.startsWith(`${host}#`),
  )
  if (!matched || (!bare.includes('/') && !bare.includes('?') && !bare.includes('#'))) return null
  try {
    return new URL(`https://${bare}`)
  } catch {
    return null
  }
}

function slugWord(raw: string, fallback = 'entry'): string {
  return raw.trim().replace(/^\/+|\/+$/g, '').replace(/\.spw$/i, '').replace(/[^A-Za-z0-9._-]+/g, '_') || fallback
}

/** A URL's path as a dotted name, each step a word: /books/one/ is books.one; none at the root. */
function routeOf(url: URL): string {
  return url.pathname.split('/').map(step => {
    try { return decodeURIComponent(step) } catch { return step }
  }).map(step => step.replace(/\.(html?|spw)$/i, '').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, ''))
    .filter(Boolean).join('.')
}

function firstLineOf(text: string, fallback: string): string {
  return text.split('\n').map(l => l.trim()).find(Boolean) || fallback
}

interface UrlExtractState {
  url: URL
  params: URLSearchParams
  spw64: string | null
  line: string
  script?: string
  fetchUrl?: string
  unlocks: string[]
  physicsPatch: Partial<ForceConfig>
  recommendedMode: EnhancementToolMode
  arrangement?: 'ring' | 'row' | 'column' | 'together'
}

/** Shared physics/arrangement token modifiers across URL filters and raw line inputs. */
function applyTokenModifiers(tokens: Iterable<string>, state: Pick<UrlExtractState, 'unlocks' | 'physicsPatch' | 'arrangement'>): void {
  for (const raw of tokens) {
    const token = raw.trim().toLowerCase()
    if (!token) continue
    if (token === 'hush') {
      state.physicsPatch = { ...state.physicsPatch, velocityDecay: 0.78, alphaDecay: 0.08 }
      state.unlocks.push('hush-calm')
    } else if (token === 'golden' || token === 'euclid') {
      state.arrangement = 'ring'
      state.unlocks.push(token === 'golden' ? 'golden-phyllotaxis' : 'euclid-rhythm')
    } else if (token === 'night' || token === 'mono') {
      state.unlocks.push(`tone:${token}`)
    }
  }
}

const URL_EXTRACTORS: Partial<Record<FactshiftSiteName, (s: UrlExtractState) => void>> = {
  'spw.quest': (s) => {
    const qScript = s.params.get('script')
    const qLine = s.params.get('line') || s.params.get('spw')
    const exampleId = s.params.get('example')
    const queryQ = s.params.get('q')
    if (qScript) {
      s.script = qScript
      s.line = firstLineOf(qScript, s.line)
      s.unlocks.push('script-ingest')
    } else if (qLine) {
      s.line = qLine.trim()
      s.fetchUrl = `https://spw.quest/card.txt?line=${encodeURIComponent(s.line)}`
      s.unlocks.push('card-fetch', 'pivot-ready')
    } else if (s.url.pathname === '/pivot') {
      s.recommendedMode = 'spw'
      s.unlocks.push('pivot-joints')
    } else if (exampleId) {
      if (!s.spw64) s.line = `?example[${slugWord(exampleId)}]{file}(guide)<spw.quest>`
      s.fetchUrl = 'https://spw.quest/quest.json'
    } else if (queryQ) {
      if (!s.spw64) s.line = `?search[${slugWord(queryQ)}]<spw.quest>`
      s.recommendedMode = 'filter'
    } else {
      const seg = s.url.pathname.replace(/^\/+|\/+$/g, '')
      if (seg && seg !== 'llms.txt' && seg !== 'quest.json') {
        if (!s.spw64) {
          try { s.line = decodeURIComponent(seg) } catch { s.line = seg }
        }
        s.fetchUrl = `https://spw.quest/card.txt?line=${encodeURIComponent(s.line)}`
      } else {
        if (!s.spw64) s.line = '?spw.quest{guide; pivot; shelf}'
        s.fetchUrl = 'https://spw.quest/quest.json'
      }
    }
  },
  'spwashi.com': (s) => {
    const spwSource = s.params.get('spw_source') || s.params.get('spw')
    const sample = s.params.get('spw_sample')
    if (spwSource) {
      s.script = spwSource
      s.line = firstLineOf(spwSource, s.line)
      s.unlocks.push('parser-trace-unlock')
    } else if (sample && !s.spw64) {
      s.line = `#>sample[${slugWord(sample)}]<spwashi.com>`
    } else if (!s.spw64) {
      const route = s.url.pathname.replace(/^\/+|\/+$/g, '').replace(/\//g, '.')
      s.line = route ? `#>${route}<spwashi.com>` : '#>spwashi.com{software.art}'
    }
  },
  'tealstripesvibes.com': (s) => {
    const parts = s.url.pathname.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean)
    const rawSeed = s.params.get('seed') || (parts[0]?.startsWith('@') ? parts[0].slice(1) : parts[0]) || 'harbor'
    const seed = slugWord(rawSeed, 'harbor')
    const mask = s.params.get('mask') || parts[1] || 'pramgs'
    const filters = (s.params.get('filter') || parts[2] || '').split(/[,+ ]/).map(f => f.trim()).filter(Boolean)
    applyTokenModifiers(filters, s)
    if (!s.spw64) {
      const body = filters.length ? `{${filters.join(', ')}}` : '{palette, rhythm, motion}'
      s.line = `~${seed}[${mask}]${body}<tealstripesvibes.com>`
    }
    const q = new URLSearchParams({ seed, mask, ...(filters.length ? { filter: filters.join(',') } : {}) })
    s.fetchUrl = `https://tealstripesvibes.com/tuple?${q.toString()}`
  },
  'texture.website': (s) => {
    const slug = slugWord(s.url.pathname, 'vellum')
    const facets = [s.params.get('light'), s.params.get('process'), s.params.get('wear')]
      .filter(Boolean)
      .map(v => slugWord(String(v)))
    if (!s.spw64) s.line = `^${slug}[material]{${facets.length ? facets.join(', ') : 'tooth, grain, light'}}<texture.website>`
    s.fetchUrl = `https://texture.website/${slug}.spw`
    s.unlocks.push('material-taxonomy')
  },
  'wap.mom': (s) => {
    const seg = slugWord(s.url.pathname, '')
    if (!s.spw64) s.line = seg ? `.${seg}(periodical)<wap.mom>` : '.wap.mom{pi; e}'
    s.fetchUrl = 'https://wap.mom/now.json'
  },
  'autonomous.feedback': (s) => {
    const target = slugWord(s.url.pathname, 'spw.quest')
    if (!s.spw64) s.line = `$feedback[${target}]{sensors}<autonomous.feedback>`
    s.fetchUrl = `https://autonomous.feedback/${target}/config.json`
  },
  'attention.productions': (s) => {
    if (!s.spw64) {
      const shot = slugWord(s.params.get('shot') || 'frame')
      const light = slugWord(s.params.get('light') || 'lamplight')
      const ratio = slugWord(s.params.get('ratio') || 'scope')
      s.line = `!${shot}[${ratio}]{${light}}<attention.productions>`
    }
  },
  'mutex.buzz': (s) => {
    if (!s.spw64) s.line = '=mutex.buzz[lock]{hold ~> release}'
  },
  'lore.land': (s) => {
    if (s.spw64) return
    const steps = routeOf(s.url).split('.').filter(Boolean)
    const chapter = steps[0] === 'book' && steps[1] === 'chapter' ? Number.parseInt(steps[2] ?? '', 10) : Number.NaN
    if (Number.isFinite(chapter) && chapter > 0) {
      // Its books are thirteen chapters each: chapter 14 opens book 2.
      s.line = `~chapter[${chapter}](book.${Math.ceil(chapter / 13)})<lore.land>`
      s.unlocks.push('chapter-sequence')
    } else if (steps.length >= 2) {
      // A page in a section names its section as its mode, and any section above as its scene:
      // /characters/boof.html is ~boof[characters], /pie/unlocks/groove is ~groove[unlocks](pie).
      const [word, section, ...above] = [...steps].reverse()
      s.line = `~${word}[${section}]${above.length ? `(${above.reverse().join('.')})` : ''}<lore.land>`
    } else if (steps.length === 1) {
      s.line = `~${steps[0]}<lore.land>`
    }
  },
}

function buildMatch(
  profile: DomainEnhancementProfile,
  sourceKind: DomainNoveltyMatch['sourceKind'],
  rawInput: string,
  state: Pick<UrlExtractState, 'line' | 'script' | 'fetchUrl' | 'unlocks' | 'physicsPatch' | 'recommendedMode' | 'arrangement'>,
): DomainNoveltyMatch {
  const unlocks = [...new Set(state.unlocks)]
  return {
    host: profile.host,
    sourceKind,
    rawInput,
    profile,
    line: state.line,
    script: state.script,
    fetchUrl: state.fetchUrl,
    unlocks,
    physicsPatch: state.physicsPatch,
    recommendedMode: state.recommendedMode,
    prefersParticles: profile.prefersParticles,
    arrangement: state.arrangement,
    summary: `${profile.host} · unlocked ${unlocks.slice(0, 3).join(', ')}`,
  }
}

function parseUrlForDomain(url: URL, profile: DomainEnhancementProfile, rawInput: string): DomainNoveltyMatch {
  const spw64 = fromSpw64Safe(url.hash)
  // A site's own address, at its root, brings the line its bare name brings.
  const baseLine = profile.defaultLine ?? `${profile.sigil === '{}' ? '' : profile.sigil}${profile.host}`
  const state: UrlExtractState = {
    url,
    params: url.searchParams,
    spw64,
    line: spw64 ? firstLineOf(spw64, baseLine) : baseLine,
    script: spw64 ?? undefined,
    fetchUrl: profile.defaultEndpoint,
    unlocks: [...profile.unlocks],
    physicsPatch: { ...profile.physicsPatch },
    recommendedMode: profile.recommendedMode,
    arrangement: profile.arrangement,
  }
  const queryMode = state.params.get('mode') as EnhancementToolMode | null
  if (queryMode && VALID_MODES.has(queryMode)) state.recommendedMode = queryMode

  const extractor = URL_EXTRACTORS[profile.host]
  if (extractor) extractor(state)
  else if (!spw64 && state.params.has('spw')) state.line = state.params.get('spw')!.trim()
  else if (!spw64) {
    // A site with no reader of its own keeps its route as the line: the path's
    // steps joined by the tight join, under the site's mark, with the site as
    // its concept (lore.land/books/one is ~books.one<lore.land>), as
    // spwashi.com's routes read.
    const route = routeOf(state.url)
    if (route) state.line = `${profile.sigil === '{}' ? '' : profile.sigil}${route}<${profile.host}>`
  }

  return buildMatch(profile, 'url', rawInput, state)
}

/**
 * Detect whether a user-entered title, prompt, or pasted URL invokes one of the
 * ecosystem domains as a novelty input, and return its unlocked tooling configuration.
 */
export function parseDomainNoveltyInput(rawInput: string): DomainNoveltyMatch | null {
  const trimmed = String(rawInput ?? '').trim()
  if (!trimmed) return null

  const asUrl = tryParseUrl(trimmed)
  if (asUrl) {
    const host = asUrl.hostname.toLowerCase().replace(/^www\./, '')
    const profile = ECOSYSTEM_ENHANCEMENTS[host]
    if (profile) return parseUrlForDomain(asUrl, profile, trimmed)
  }

  const lead = trimmed.replace(MARKS_PREFIX, '').split(/[\s{[(<:/]/)[0].toLowerCase().replace(/^www\./, '')
  // A line whose concept names a site is that site's line too: ~books.one<lore.land>.
  const concept = /<([A-Za-z0-9.-]+)>\s*$/.exec(trimmed)?.[1].toLowerCase().replace(/^www\./, '') ?? ''
  const head = ECOSYSTEM_ENHANCEMENTS[lead] ? lead : concept
  const profile = ECOSYSTEM_ENHANCEMENTS[head]
  if (!profile) return null

  const isBare = trimmed.toLowerCase() === head || trimmed.toLowerCase() === `www.${head}`
  const defaultBare = profile.defaultLine
    ?? (profile.sigil && head !== 'attention.productions' && head !== 'mutex.buzz' ? `${profile.sigil}${head}` : trimmed)

  const state = {
    line: isBare ? defaultBare : trimmed,
    fetchUrl: profile.defaultEndpoint,
    unlocks: [...profile.unlocks],
    physicsPatch: { ...profile.physicsPatch },
    recommendedMode: profile.recommendedMode,
    arrangement: profile.arrangement,
  }
  applyTokenModifiers(trimmed.split(/[^A-Za-z0-9_-]+/), state)
  return buildMatch(profile, isBare ? 'domain' : 'line', trimmed, state)
}

/**
 * The line a visit's address holds (?spw=, with ?title= beside it): an
 * ecosystem site's address carried as the line reads as that site's line, as
 * a paste into the Spw prompt reads it; with no line, a title that names a
 * site or one of its addresses brings the site's line; otherwise the line as
 * written, or none.
 */
export function arrivingLine(written: string, title: string): string {
  const line = written.trim()
  const asUrl = line ? parseDomainNoveltyInput(line) : null
  if (asUrl?.sourceKind === 'url') return asUrl.line
  if (line) return line
  return (title.trim() && parseDomainNoveltyInput(title)?.line) || ''
}
