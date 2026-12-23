export const FORCE_DEFAULTS = {
  alpha: 0.35,
  alphaTarget: 0,
  alphaDecay: 0.05,
  velocityDecay: 0.52,
  charge: -30,
  centerStrength: 0.05,
} as const

export const FORCE_INTERACTION_DEFAULTS = {
  dragAlpha: 0.22,
  dragAlphaTarget: 0.12,
  boundingBoxStrength: 0.22,
  boundingAlphaFloor: 0.12,
  gravityStrength: 0.22,
  settleAlpha: 0.02,
  // A selection's breath: enough heat to draw in a little, and rest.
  breathAlpha: 0.14,
  throwAlpha: 0.5,
  // While a thrown node travels home: the heat held, how near is home, and
  // how long before it stops trying.
  throwAlphaTarget: 0.3,
  homeWithin: 12,
  homingMs: 6000,
  // After a later setup (a link drawn, a rename, a resize, a line edit): a
  // gentle, steady warmth until the line's parts are near their slots.
  reinitAlpha: 0.15,
  // More for parts with farther to go: this much heat at this far from home
  // (px), so a new line is on its seats in about a second, as an edit is.
  reinitFarAlpha: 0.34,
  reinitFar: 160,
  reinitAlphaTarget: 0.15,
  reinitHomeWithin: 24,
  reinitMs: 4000,
  // Still: slower than this (px a tick), once a moment has passed.
  stillSpeed: 0.15,
  stillAfterMs: 400,
  // After a hand has pushed the line's parts: a low, steady warmth until they
  // stop, so they come back to the rest the line gave them and not short of it
  // (2026-11-11: a part 6.6px off came back to 0.22px at 0.1, to 0.63px at 0.06).
  restAlphaTarget: 0.1,
  restStillSpeed: 0.02,
  restMs: 3000,
} as const
