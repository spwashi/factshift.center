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
} as const
