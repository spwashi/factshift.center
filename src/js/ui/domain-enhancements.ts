// Applies ecosystem domain enhancements when a peer domain appears as a
// title, prompt, or pasted URL in factshift.center: configures domain accent
// tokens, physics feel presets, optional CORS live hydration, and clean receipts.
import { getSiteConfig } from '../../ts/domains/config'
import { parseDomainNoveltyInput, type DomainNoveltyMatch } from '../../ts/domains/novelty'
import { setDimensionalForceStrength } from '../../ts/simulation/dimensional-forces'
import { ensureSpwashiInterface } from '../spwashi/interface'
import { reinitSpwashi } from '../spwashi/simulation-state'
import { getHeldLine, setHeldLine } from '../modes/spw/held-line'
import { particlesOn, toggleParticles } from '../modes/spw/reading'
import { sayNearHandle } from './handle-said'

let activeHost: string | null = null
let activeHydrationKey = ''
const hydratedCache = new Map<string, string[]>()

async function ingestIntoSpwTalk(text: string, source: string, ingest: boolean): Promise<void> {
  const { loadSpwText } = await import('../modes/spw/spw-talk')
  loadSpwText(text, source, { ingest })
}

function applyRootDomainTokens(match: DomainNoveltyMatch | null): void {
  const root = document.documentElement
  if (!match) {
    if (!activeHost) return
    activeHost = null
    delete root.dataset.noveltyDomain
    const hostConfig = getSiteConfig(typeof window !== 'undefined' ? window.location.hostname : 'factshift.center')
    if (hostConfig.accentHue !== undefined) {
      root.style.setProperty('--domain-hue', String(hostConfig.accentHue))
      root.style.setProperty('--domain-accent', hostConfig.accentColor ?? `hsl(${hostConfig.accentHue}, 70%, 50%)`)
    } else {
      root.style.removeProperty('--domain-hue')
      root.style.removeProperty('--domain-accent')
    }
    return
  }

  activeHost = match.host
  root.dataset.noveltyDomain = match.host
  root.style.setProperty('--domain-hue', String(match.profile.accentHue))
  root.style.setProperty('--domain-accent', match.profile.ringColor)
}

function applyPhysicsEnhancements(match: DomainNoveltyMatch): void {
  const forces = ensureSpwashiInterface().parameters.forces as Record<string, unknown>
  let changed = false
  for (const [key, value] of Object.entries(match.physicsPatch)) {
    if (typeof value === 'number' && forces[key] !== value) {
      forces[key] = value
      changed = true
    }
  }
  setDimensionalForceStrength(match.profile.dimension, 1.0)
  if (match.prefersParticles && !particlesOn()) {
    toggleParticles()
    changed = true
  }
  if (changed) reinitSpwashi()
}

type JsonExtractor = (data: Record<string, unknown>, fallbackLine: string) => string[]

const REMOTE_JSON_EXTRACTORS: Record<string, JsonExtractor> = {
  'tealstripesvibes.com': (data, fallbackLine) => {
    const seed = String(data.seed ?? 'harbor')
    const mask = String(data.mask ?? 'pramgs')
    const vibe = data.vibe as Record<string, unknown> | undefined
    const angle = Number(vibe?.angle ?? 90)
    const mood = String(vibe?.mood ?? seed).replace(/\s+/g, '_')
    return [`~${seed}[${mask}]{${mood}}(angle_${Math.round(angle)})<tealstripesvibes.com>`, fallbackLine]
  },
  'wap.mom': (data) => {
    if (!Array.isArray(data.issues)) return []
    return (data.issues as Array<{ series?: string; no?: number; slug?: string }>)
      .slice(0, 4)
      .map(i => `.${String(i.slug ?? 'issue')}[${i.series ?? 'pi'}_${i.no ?? 0}]<wap.mom>`)
  },
  'spw.quest': (data) => (typeof data.revision === 'string'
    ? [`?spw.quest[${data.revision.slice(0, 8)}]{learn; build; specimens; pivot}`]
    : []),
}

async function hydrateRemoteLines(match: DomainNoveltyMatch): Promise<void> {
  if (!match.fetchUrl || typeof fetch !== 'function' || match.host === 'mutex.buzz') return
  const key = `${match.host}:${match.fetchUrl}`
  if (activeHydrationKey === key) return
  activeHydrationKey = key

  const cached = hydratedCache.get(key)
  if (cached?.length) {
    await ingestIntoSpwTalk(cached.join('\n'), match.host, false)
    return
  }

  try {
    const response = await fetch(match.fetchUrl, { mode: 'cors' })
    if (!response.ok) return
    const contentType = response.headers.get('content-type') || ''
    let lines: string[] = []
    if (contentType.includes('json')) {
      const data = await response.json() as Record<string, unknown>
      const extract = REMOTE_JSON_EXTRACTORS[match.host]
      if (extract && data && typeof data === 'object') lines = extract(data, match.line)
    } else {
      const text = (await response.text()).trim()
      if (text) lines = text.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('//')).slice(0, 6)
    }
    if (!lines.length) return
    hydratedCache.set(key, lines)
    await ingestIntoSpwTalk(lines.join('\n'), match.host, false)
    sayNearHandle(`${match.summary} · +${lines.length} live`)
  } catch {
    // Offline or blocked CORS stays quietly on the deterministic local synthesis.
  }
}

function applyMatch(match: DomainNoveltyMatch, includeLineOrScript: boolean): void {
  applyRootDomainTokens(match)
  applyPhysicsEnhancements(match)
  if (includeLineOrScript) {
    if (match.script) void ingestIntoSpwTalk(match.script, match.host, true)
    else if (match.line && match.line !== getHeldLine()) setHeldLine(match.line)
  }
  sayNearHandle(match.summary)
  if (match.fetchUrl && (includeLineOrScript || match.sourceKind === 'url')) {
    void hydrateRemoteLines(match)
  }
}

/**
 * Configure canvas accent, physics, and tool readiness when the held title
 * names an ecosystem domain; restores defaults smoothly when moving away.
 */
export function applyDomainNoveltyForTitle(title: string): DomainNoveltyMatch | null {
  const match = parseDomainNoveltyInput(title)
  if (!match) {
    applyRootDomainTokens(null)
    return null
  }
  applyMatch(match, false)
  return match
}

/**
 * Parse and apply an ecosystem URL or novelty domain in one pass when `accept`
 * permits, returning the match synchronously for immediate field/receipt updates.
 */
export function submitDomainNovelty(
  rawInput: string,
  accept: (match: DomainNoveltyMatch) => boolean = () => true,
): DomainNoveltyMatch | null {
  const match = parseDomainNoveltyInput(rawInput)
  if (!match || !accept(match)) return null
  applyMatch(match, true)
  return match
}
