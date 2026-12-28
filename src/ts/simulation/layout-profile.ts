// Device- and expression-aware geometry for held lines and file maps.
//
// Keeps a held expression readable from a narrow portrait phone to a wide
// desktop monitor without dropping structure or colliding with the heading
// above or the focal handle below. Pure: no DOM access, so unit tests and
// browser projections read the exact same numbers.

export type DeviceClass = 'phone' | 'compact' | 'landscape-short' | 'desktop' | 'wide'

export type LayoutMode = 'auto' | 'stack' | 'row' | 'compact' | 'typeset'
/** Preferred size of the same layout: close packs in, room is the measure, wide opens it. */
export type LayoutScale = 'close' | 'room' | 'wide'

export const LAYOUT_MODES: readonly LayoutMode[] = ['auto', 'stack', 'row', 'compact', 'typeset']
export const LAYOUT_SCALES: readonly LayoutScale[] = ['close', 'room', 'wide']

export interface ViewportMetrics {
  width: number
  height: number
  coarse?: boolean
  layoutMode?: LayoutMode
  /** Preferred size of a held line. Radii and its own gaps stay in proportion. Packing pitch is separate. `room` is 1. */
  scale?: LayoutScale
  safeTop?: number
  safeBottom?: number
  safeLeft?: number
  safeRight?: number
}

export interface ExpressionShape {
  isCompound: boolean
  compoundSides: number
  partCount: number
  hasNested: boolean
  hasScene: boolean
  hasConcept: boolean
  hasMode: boolean
  isBinding: boolean
  isPath: boolean
  isOrdinal: boolean
  isList: boolean
}

export interface LineLayoutProfile {
  device: DeviceClass
  mode: LayoutMode
  coarse: boolean
  box: { x: number; y: number; w: number; h: number }
  /** Stack joined expressions (`a ~ b`) vertically instead of side by side. */
  stackCompound: boolean
  /** Vertical gap (px) between stacked compound clauses. */
  compoundGapY: number
  /** Horizontal gap share between side-by-side compound clauses. */
  compoundGapX: number
  /** Radii scaled softly for viewport while respecting touch targets on coarse pointers. */
  wordR: number
  nestedWordR: number
  partR: number
  sceneR: number
  primedR: number
  nestedPrimedR: number
  /** Vertical band gaps and figure minimums. */
  bandGap: number
  nestedBandGap: number
  ringMinR: number
  pathStep: number
  nestedMinW: number
  nestedMaxW: number
  /** Definition region horizontal inset share (`x` and `w`). */
  definitionX: number
  definitionW: number
  /** Bottom inset kept clear of focal square and held-expression bar. */
  bottomGuard: number
}

export interface MapGridProfile {
  device: DeviceClass
  cols: number
  rows: number
  marginX: number
  marginTop: number
  marginBottom: number
  cellPad: number
  depth: 0 | 1
}

export const DEFAULT_EXPRESSION_SHAPE: ExpressionShape = {
  isCompound: false,
  compoundSides: 1,
  partCount: 0,
  hasNested: false,
  hasScene: false,
  hasConcept: false,
  hasMode: false,
  isBinding: false,
  isPath: false,
  isOrdinal: false,
  isList: false,
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

export const isLayoutMode = (value: string): value is LayoutMode =>
  (LAYOUT_MODES as readonly string[]).includes(value)

export const isLayoutScale = (value: string): value is LayoutScale =>
  (LAYOUT_SCALES as readonly string[]).includes(value)

/** One axis for every layout metaphor. `room` leaves the numbers as they are. */
export function layoutScaleFactor(scale?: LayoutScale): number {
  if (scale === 'close') return 0.82
  if (scale === 'wide') return 1.22
  return 1
}

/** Classify viewport into one of five ergonomic device bands. */
export function classifyDevice(width: number, height: number): DeviceClass {
  const w = Math.max(1, width)
  const h = Math.max(1, height)
  if (h <= 520 && w > h) return 'landscape-short'
  if (w <= 520) return 'phone'
  if (w <= 820) return 'compact'
  if (w >= 1360) return 'wide'
  return 'desktop'
}

/** Whether a device selector token in a `.spw` settings block matches this viewport. */
export function deviceMatchesSelector(selector: string, device: DeviceClass, coarse = false): boolean {
  const token = selector.trim().toLowerCase()
  if (!token) return false
  if (token === device) return true
  if (token === 'mobile') return device === 'phone' || device === 'compact'
  if (token === 'tablet') return device === 'compact'
  if (token === 'short' || token === 'landscape') return device === 'landscape-short'
  if (token === 'coarse' || token === 'touch') return coarse
  if (token === 'fine' || token === 'pointer') return !coarse
  return false
}

/** Bottom clearance (px) kept free for focal controls and held-expression bar. */
export function stageBottomGuard(width: number, height: number, safeBottom = 0): number {
  const device = classifyDevice(width, height)
  const base = device === 'phone'
    ? 76
    : device === 'compact'
      ? 62
      : device === 'landscape-short'
        ? 46
        : 28
  return base + Math.max(0, safeBottom)
}

/** Top clearance (px) kept free below the expression heading / safe-area inset. */
export function stageTopGuard(width: number, height: number, safeTop = 0): number {
  const device = classifyDevice(width, height)
  const pct = device === 'landscape-short' ? 0.05 : device === 'phone' ? 0.075 : 0.08
  const minPx = device === 'landscape-short' ? 28 : device === 'phone' ? 48 : 52
  const maxPx = device === 'wide' ? 96 : 80
  return clamp(Math.round(height * pct), minPx, maxPx) + Math.max(0, safeTop)
}

/** Default desktop-equivalent line layout metrics when no explicit viewport pass is active. */
export const DEFAULT_LINE_LAYOUT: Omit<LineLayoutProfile, 'box' | 'device' | 'mode' | 'coarse' | 'bottomGuard'> = {
  stackCompound: false,
  compoundGapY: 22,
  compoundGapX: 0.04,
  wordR: 34,
  nestedWordR: 24,
  partR: 16,
  sceneR: 26,
  primedR: 30,
  nestedPrimedR: 20,
  bandGap: 24,
  nestedBandGap: 24,
  ringMinR: 52,
  pathStep: 28,
  nestedMinW: 150,
  nestedMaxW: 280,
  definitionX: 0.08,
  definitionW: 0.84,
}

/**
 * Compute stage box, node radii, vertical band gaps, and compound stacking
 * tailored to both the active device band and the held expression's shape.
 */
export function stageBoxForLine(
  viewport: ViewportMetrics,
  shape: Partial<ExpressionShape> = {},
): LineLayoutProfile {
  const width = Math.max(240, viewport.width)
  const height = Math.max(240, viewport.height)
  const device = classifyDevice(width, height)
  const mode: LayoutMode = viewport.layoutMode && isLayoutMode(viewport.layoutMode) ? viewport.layoutMode : 'auto'
  const coarse = Boolean(viewport.coarse)
  const full: ExpressionShape = { ...DEFAULT_EXPRESSION_SHAPE, ...shape }

  const safeLeft = Math.max(0, viewport.safeLeft ?? 0)
  const safeRight = Math.max(0, viewport.safeRight ?? 0)
  const top = stageTopGuard(width, height, viewport.safeTop ?? 0)
  const bottomGuard = stageBottomGuard(width, height, viewport.safeBottom ?? 0)
  const sidePad = device === 'phone' ? 10 : device === 'compact' ? 18 : 28
  const availW = Math.max(200, width - safeLeft - safeRight - sidePad * 2)
  const availH = Math.max(160, height - top - bottomGuard)

  // Expression-driven column width: simple expressions keep an intimate column;
  // compound chains, nested trees, and long paths open out when space allows.
  let targetMaxW = 620
  if (full.isCompound && mode !== 'stack') {
    const chain = Math.max(2, full.compoundSides)
    targetMaxW = device === 'wide'
      ? Math.min(980, 420 * chain)
      : device === 'desktop'
        ? Math.min(840, 380 * chain)
        : 680
  } else if (full.hasNested || (full.isPath && full.partCount >= 4)) {
    targetMaxW = device === 'wide' ? 780 : device === 'desktop' ? 720 : 620
  } else if (full.partCount >= 6) {
    targetMaxW = device === 'wide' ? 740 : 680
  } else if (full.partCount <= 1 && !full.isBinding && !full.hasScene && !full.hasConcept && !full.isList) {
    targetMaxW = device === 'wide' ? 560 : 520
  }
  if (mode === 'compact') {
    targetMaxW = Math.min(targetMaxW, 540)
  }

  const widthShare = device === 'phone' ? 0.98 : device === 'compact' ? 0.94 : 0.92
  const w = Math.min(availW, width * widthShare, targetMaxW)
  const x = safeLeft + sidePad + (availW - w) / 2

  // Stack compounds vertically on narrow viewports so each side keeps legible room,
  // unless the user explicitly requested `layout=row` or `layout=stack`.
  const sideCount = Math.max(2, full.compoundSides)
  const perSideW = (w * (1 - 0.04 * (sideCount - 1))) / sideCount
  const stackCompound = full.isCompound && (
    mode === 'stack'
      ? true
      : mode === 'row'
        ? false
        : device === 'phone' || perSideW < 210
  )

  const compact = mode === 'compact' || device === 'phone' || device === 'landscape-short'
  const preferred = layoutScaleFactor(viewport.scale)
  const rScale = preferred * (mode === 'compact'
    ? 0.86
    : device === 'landscape-short'
      ? 0.82
      : device === 'phone'
        ? (coarse ? 0.9 : 0.86)
        : device === 'compact'
          ? 0.94
          : device === 'wide'
            ? 1.04
            : 1)

  const partFloor = coarse ? 14 : 12
  const wordFloor = coarse ? 26 : 24
  const wordR = Math.max(wordFloor, Math.round(DEFAULT_LINE_LAYOUT.wordR * rScale))
  const nestedWordR = Math.max(18, Math.round(DEFAULT_LINE_LAYOUT.nestedWordR * rScale))
  const partR = Math.max(partFloor, Math.round(DEFAULT_LINE_LAYOUT.partR * rScale))
  const sceneR = Math.max(19, Math.round(DEFAULT_LINE_LAYOUT.sceneR * rScale))
  const primedR = Math.max(22, Math.round(DEFAULT_LINE_LAYOUT.primedR * rScale))
  const nestedPrimedR = Math.max(16, Math.round(DEFAULT_LINE_LAYOUT.nestedPrimedR * rScale))

  const denseParts = full.partCount >= 6 || full.hasNested
  const bandGap = device === 'landscape-short'
    ? 14
    : mode === 'compact'
      ? 16
      : device === 'phone'
        ? (denseParts ? 16 : 18)
        : full.hasScene && full.hasConcept
          ? 22
          : DEFAULT_LINE_LAYOUT.bandGap
  const nestedBandGap = Math.max(21, Math.round((compact ? 21 : DEFAULT_LINE_LAYOUT.nestedBandGap) * preferred))
  const ringMinR = device === 'phone'
    ? Math.max(38, Math.round(44 + Math.min(full.partCount, 5) * 1.5))
    : device === 'landscape-short'
      ? 40
      : mode === 'compact'
        ? 44
        : DEFAULT_LINE_LAYOUT.ringMinR
  const bandScaled = Math.round(bandGap * preferred)
  const pathStep = device === 'landscape-short'
    ? 18
    : device === 'phone' || mode === 'compact'
      ? 22
      : DEFAULT_LINE_LAYOUT.pathStep

  const baseNestedMinW = device === 'phone' ? 124 : compact ? 136 : DEFAULT_LINE_LAYOUT.nestedMinW
  const baseNestedMaxW = device === 'phone'
    ? Math.max(160, Math.round(w * 0.88))
    : device === 'wide' && full.hasNested
      ? 310
      : DEFAULT_LINE_LAYOUT.nestedMaxW
  // Scale nested container widths harmoniously with =scale[close|room|wide] so larger nodes get matching container room.
  const nestedMinW = Math.min(Math.round(w * 0.85), Math.round(baseNestedMinW * preferred))
  const nestedMaxW = Math.min(Math.round(w * 0.94), Math.max(nestedMinW, Math.round(baseNestedMaxW * preferred)))

  // Narrow phones and `wide` scale give the { } body slightly wider horizontal share so wrapped lines breathe.
  const baseDefX = device === 'phone' ? 0.03 : device === 'compact' ? 0.05 : DEFAULT_LINE_LAYOUT.definitionX
  const definitionX = viewport.scale === 'wide'
    ? Math.max(0.02, Number((baseDefX * 0.72).toFixed(3)))
    : viewport.scale === 'close'
      ? Math.min(0.14, Number((baseDefX * 1.18).toFixed(3)))
      : baseDefX
  const definitionW = 1 - definitionX * 2

  return {
    device,
    mode,
    coarse,
    box: { x, y: top, w, h: availH },
    stackCompound,
    compoundGapY: Math.round((device === 'landscape-short' ? 14 : device === 'phone' ? 18 : 24) * preferred),
    compoundGapX: device === 'compact' ? 0.03 : DEFAULT_LINE_LAYOUT.compoundGapX,
    wordR,
    nestedWordR,
    partR,
    sceneR,
    primedR,
    nestedPrimedR,
    bandGap: bandScaled,
    nestedBandGap,
    ringMinR: Math.round(ringMinR * preferred),
    pathStep: Math.round(pathStep * preferred),
    nestedMinW,
    nestedMaxW,
    definitionX,
    definitionW,
    bottomGuard,
  }
}

/** Device-aware grid metrics for `file-map.ts` (whole file and feature clusters). */
export function mapGridForViewport(
  count: number,
  viewport: ViewportMetrics,
  kind: 'whole' | 'cluster' = 'whole',
): MapGridProfile {
  const n = Math.max(1, count)
  const width = Math.max(240, viewport.width)
  const height = Math.max(240, viewport.height)
  const device = classifyDevice(width, height)
  const marginX = device === 'phone' ? 12 : device === 'compact' ? 24 : kind === 'whole' ? 40 : 48
  const marginTop = stageTopGuard(width, height, viewport.safeTop ?? 0)
  const marginBottom = stageBottomGuard(width, height, viewport.safeBottom ?? 0)
  const usableW = Math.max(180, width - marginX * 2)
  const usableH = Math.max(160, height - marginTop - marginBottom)

  let cols: number
  if (viewport.layoutMode === 'stack') {
    cols = 1
  } else if (device === 'phone') {
    cols = kind === 'whole' ? (n <= 4 ? 1 : 2) : (n <= 3 ? 1 : 2)
  } else if (device === 'compact') {
    cols = Math.min(n, Math.max(1, Math.min(3, Math.ceil(Math.sqrt(n * (usableW / usableH))))))
  } else if (kind === 'whole') {
    cols = Math.min(n, Math.max(1, Math.ceil(Math.sqrt(n * (usableW / usableH)))))
  } else {
    cols = Math.min(n, Math.max(1, Math.ceil(Math.sqrt(n))))
  }
  const rows = Math.ceil(n / cols)
  const cellW = usableW / cols
  const depth: 0 | 1 = n > 4 || cellW < 280 || device === 'phone' ? 1 : 0
  const cellPad = device === 'phone' ? 6 : 12

  return { device, cols, rows, marginX, marginTop, marginBottom, cellPad, depth }
}

/** Each map row clears its tallest expression, leaving the title and bottom edge free. */
export function expressionRows(heights: number[], columns: number, minimum: number, top: number) {
  if (!Number.isInteger(columns) || columns < 1) throw new RangeError("Expected a positive column count")
  const rows: { y: number; height: number }[] = []
  let y = top
  for (let i = 0; i < heights.length; i += columns) {
    const height = Math.max(minimum, Math.max(...heights.slice(i, i + columns)) + 64)
    rows.push({ y, height })
    y += height
  }
  return { rows, height: y - top }
}
