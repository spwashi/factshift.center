// Scene tune for the operator forces.
//
// Cousin of lore.land book/scripts/home/pie/tune/scene.mjs. The pie names a
// scene with handles (=feel[jazz], =song_space[hall], =steps[felt], =wap[cream]).
// The canvas names the same feel in five words, and a held line can lean the
// same shelves (boon, bane, bone, bonk, honk). 1 is the physics as written.

export interface SceneTune {
  settle: number
  lift: number
  wonder: number
  heavy: number
  push: number
  cohesion: number
}

export const EVEN_TUNE: SceneTune = {
  settle: 1,
  lift: 1,
  wonder: 1,
  heavy: 1,
  push: 1,
  cohesion: 1,
}

/** The five scenes the feel card offers. Field is the physics as written. */
export const SCENE_WORDS: Record<string, { tune: SceneTune, says: string }> = {
  field: {
    tune: EVEN_TUNE,
    says: 'The place as written. Each mark moves as it reads.',
  },
  parlour: {
    tune: { settle: 1.12, lift: 0.9, wonder: 0.85, heavy: 1.08, push: 0.85, cohesion: 1.15 },
    says: 'Close and warm. Ground holds. Questions stay near the table.',
  },
  hall: {
    tune: { settle: 0.78, lift: 1.18, wonder: 1.4, heavy: 0.9, push: 1, cohesion: 1.05 },
    says: 'The room answers. Questions drift. A lift gets a balcony.',
  },
  carnival: {
    tune: { settle: 0.84, lift: 1.32, wonder: 1.22, heavy: 0.92, push: 1.28, cohesion: 0.9 },
    says: 'A whistle in a meeting. Lifts come early. Actions make more room.',
  },
  hush: {
    tune: { settle: 1.35, lift: 0.72, wonder: 0.7, heavy: 1.2, push: 0.55, cohesion: 1.1 },
    says: 'Socks in the hallway. Motion dies sooner. Nobody shoves.',
  },
}

const clamp = (n: number) => Math.max(0.45, Math.min(1.85, n))

/** A line’s handles and shelf words, as extra multipliers on a scene. */
function lineLean(line: string): Partial<SceneTune> {
  const src = String(line || '')
  const lean: Partial<SceneTune> = {}
  const add = (part: Partial<SceneTune>) => {
    (Object.keys(part) as (keyof SceneTune)[]).forEach((key) => {
      lean[key] = (lean[key] ?? 1) * (part[key] ?? 1)
    })
  }
  if (/=feel\[jazz\]|\bjazz\b/i.test(src)) add({ settle: 0.9, wonder: 1.2, lift: 1.08 })
  if (/=swing\[(?:lilt|deep)\]/i.test(src)) add({ lift: 1.15, settle: 0.92 })
  if (/=swing\[straight\]/i.test(src)) add({ settle: 1.12, lift: 0.9 })
  if (/=song_space\[hall\]/i.test(src)) add({ wonder: 1.25, settle: 0.88 })
  if (/=song_space\[close\]/i.test(src)) add({ settle: 1.15, wonder: 0.8 })
  if (/=steps\[felt\]/i.test(src)) add({ settle: 1.2, push: 0.85 })
  if (/=steps\[tiptoe\]/i.test(src)) add({ settle: 0.85, wonder: 1.1 })
  if (/=wap\[(?:cream|bell)\]/i.test(src)) add({ lift: 1.12, push: 1.1 })
  if (/=wap\[pillow\]/i.test(src)) add({ push: 0.75, heavy: 1.15 })
  if (/\bboon\b/i.test(src)) add({ cohesion: 1.12, lift: 1.06 })
  if (/\bbane\b/i.test(src)) add({ push: 1.15 })
  if (/\bbone\b/i.test(src)) add({ settle: 1.1, heavy: 1.08 })
  if (/\bbonk\b/i.test(src)) add({ push: 1.2 })
  if (/\bhonk\b/i.test(src)) add({ wonder: 1.15, lift: 1.06 })
  return lean
}

/**
 * The tune for this tick. `scene` is the feel card’s word (or ?scene=).
 * The held line leans it the way a pie board line would.
 */
export function tuneFrom(line: string, scene: string | null | undefined): SceneTune {
  const word = scene && SCENE_WORDS[scene] ? scene : 'field'
  const base = SCENE_WORDS[word].tune
  const lean = lineLean(line)
  const keys = Object.keys(EVEN_TUNE) as (keyof SceneTune)[]
  const tune = { ...EVEN_TUNE }
  keys.forEach((key) => {
    tune[key] = clamp(base[key] * (lean[key] ?? 1))
  })
  return tune
}
