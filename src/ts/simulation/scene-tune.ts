// Scene tune for the operator forces.
//
// Cousin of lore.land book/scripts/home/pie/tune/scene.mjs. The pie names a
// scene with handles (=feel[jazz], =song_space[hall], =steps[felt], =wap[cream]).
// The canvas names the same feel in five words, and a held line can lean the
// same shelves (boon, bane, bone, bonk, honk). 1 is the physics as written.
//
// A scene is a tune and a light, as every unit that reads carries an energy
// and a colour (.spw/shaders/index.spw, light_and_heat): the tune scales the
// operators' forces and a hot node's heat, and the light tints and dims every
// node on the stage, under each node's own (physics-params.ts, shine.scss).

export interface SceneTune {
  settle: number
  lift: number
  wonder: number
  heavy: number
  push: number
  cohesion: number
  /** How far a hot node moves while the field is warm (operator-physics.ts). */
  heat: number
}

export const EVEN_TUNE: SceneTune = {
  settle: 1,
  lift: 1,
  wonder: 1,
  heavy: 1,
  push: 1,
  cohesion: 1,
  heat: 1,
}

/** A scene's light on the whole stage: a tint (shine.scss) and how vivid every node shows. */
export interface SceneLight {
  tint: 'own' | 'warm' | 'cool'
  vivid: number
}

const OWN_LIGHT: SceneLight = { tint: 'own', vivid: 1 }

/** The five scenes the feel card offers. Field is the physics as written, in its own light. */
export const SCENE_WORDS: Record<string, { tune: SceneTune, light: SceneLight, says: string }> = {
  field: {
    tune: EVEN_TUNE,
    light: OWN_LIGHT,
    says: 'The place as written. Each mark moves as it reads.',
  },
  parlour: {
    tune: { settle: 1.12, lift: 0.9, wonder: 0.85, heavy: 1.08, push: 0.85, cohesion: 1.15, heat: 0.8 },
    light: { tint: 'warm', vivid: 1.05 },
    says: 'Close and warm. Ground holds. Questions stay near the table.',
  },
  hall: {
    tune: { settle: 0.78, lift: 1.18, wonder: 1.4, heavy: 0.9, push: 1, cohesion: 1.05, heat: 1.1 },
    light: { tint: 'cool', vivid: 0.9 },
    says: 'The room answers. Questions drift. A lift gets a balcony.',
  },
  carnival: {
    tune: { settle: 0.84, lift: 1.32, wonder: 1.22, heavy: 0.92, push: 1.28, cohesion: 0.9, heat: 1.5 },
    light: { tint: 'warm', vivid: 1.3 },
    says: 'A whistle in a meeting. Lifts come early. Actions make more room.',
  },
  hush: {
    tune: { settle: 1.35, lift: 0.72, wonder: 0.7, heavy: 1.2, push: 0.55, cohesion: 1.1, heat: 0.5 },
    light: { tint: 'cool', vivid: 0.6 },
    says: 'Socks in the hallway. Motion dies sooner. Nobody shoves.',
  },
}

/** The light a scene word gives the stage; an unknown word is the field's own light. */
export function sceneLight(scene: string | null | undefined): SceneLight {
  return (scene && SCENE_WORDS[scene]?.light) || OWN_LIGHT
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
