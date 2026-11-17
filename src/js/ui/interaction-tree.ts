/**
 * Spw-native interaction calculus: operator signatures, 3-level step paths,
 * bidirectional slide arithmetic, and skill-branch mastery math.
 *
 * Pure module — no required DOM globals — so UI components and Node tests
 * share one exact grammar for focal lens, menus, and ephemeral receipts.
 */

export type ConsequenceKind = 'open' | 'commit' | 'cycle' | 'toggle' | 'close' | 'inspect';

export interface SpwActionSpec {
  sigil: string;
  expr: string;
  consequence: ConsequenceKind;
  inverse?: string;
}

export interface StepPath {
  mode: string;
  menuItem?: string;
  card?: string;
  control?: string;
  level: 0 | 1 | 2 | 3;
  index?: number;
  count?: number;
}

export interface HotkeyConsequenceInput {
  family?: string;
  title: string;
  hasState?: boolean;
  index?: number;
  count?: number;
  spw?: string;
}

export interface SkillBranchSummary {
  branch: 'handle' | 'menu' | 'ground';
  sigil: string;
  found: number;
  total: number;
}

const DIRECTION_SIGIL: Record<string, string> = {
  left: '~',
  right: '!',
  up: '^',
  down: '#>',
  tap: '.',
  hold: '?',
};

/** Compact Spw operator hint for a gesture direction. */
export function directionSigil(kind: string): string {
  return DIRECTION_SIGIL[kind] ?? '·';
}

/**
 * Bidirectional continuous slide math: given a cumulative drag distance and
 * step threshold, computes the signed step offset and clamped/wrapped index.
 */
export function computeSlideDelta(
  dragPx: number,
  stepPx: number,
  count: number,
  startIndex: number,
  wrap = true,
): { offset: number; nextIndex: number } {
  if (count <= 0) return { offset: 0, nextIndex: 0 };
  if (stepPx <= 0) return { offset: 0, nextIndex: Math.max(0, Math.min(count - 1, startIndex)) };
  const raw = dragPx / stepPx;
  const offset = raw >= 0 ? Math.floor(raw) : Math.ceil(raw);
  if (wrap) {
    const nextIndex = ((startIndex + offset) % count + count) % count;
    return { offset, nextIndex };
  }
  const nextIndex = Math.max(0, Math.min(count - 1, startIndex + offset));
  return { offset, nextIndex };
}

/** Compact, reader-parseable Spw expression for the 3-level focal-lens step tree (tool -> card -> control). */
export function formatStepExpression(path: StepPath): string {
  const clean = (value?: string, fallback = 'item') => {
    const normalized = (value ?? '').trim().replace(/[\[\]{}()<>]/g, '').replace(/\s+/g, ' ');
    return normalized || fallback;
  };
  const ratio = path.index !== undefined && path.count && path.count > 1
    ? `${path.index + 1}/${path.count}`
    : '';
  const mode = clean(path.mode, 'ground');
  if (path.level === 1) {
    const item = clean(path.menuItem, mode);
    return `#>tools${ratio ? `[${ratio}]` : ''}{@${item}}`;
  }
  if (path.level === 2) {
    const card = clean(path.card, 'card');
    return `@${mode}[${card}]${ratio ? `(${ratio})` : ''}`;
  }
  if (path.level === 3) {
    const card = clean(path.card, '');
    const control = clean(path.control, 'act');
    return `@${mode}${card ? `[${card}]` : ''}{!${control}}${ratio ? `(${ratio})` : ''}`;
  }
  return `@${mode}`;
}

/**
 * Infer a Spw-native action signature and interactive consequence category for a
 * `[...]` row option or family member.
 */
export function inferHotkeySpec(input: HotkeyConsequenceInput): SpwActionSpec {
  const family = (input.family ?? '').trim();
  const title = input.title.trim();
  const lower = title.toLowerCase();
  const countSuffix = input.count && input.count > 1 && input.index !== undefined
    ? ` ~${input.index + 1}/${input.count}`
    : '';

  if (input.spw) {
    return {
      sigil: input.spw.match(/^(#>|[~?!*.^#@&=%$])/)?.[1] ?? '!',
      expr: `${input.spw}${countSuffix}`,
      consequence: input.hasState ? 'toggle' : 'commit',
    };
  }

  if (family === 'selection') {
    if (lower.includes('linked')) return { sigil: '&', expr: `&{selection}${countSuffix}`, consequence: 'commit', inverse: '.' };
    if (lower === 'as a line') return { sigil: '#>', expr: `#>spw{selection}${countSuffix}`, consequence: 'open' };
    if (lower === 'larger') return { sigil: '*', expr: `*{selection}${countSuffix}`, consequence: 'commit', inverse: '%' };
    if (lower === 'smaller') return { sigil: '%', expr: `%{selection}${countSuffix}`, consequence: 'commit', inverse: '*' };
    if (lower === 'remove') return { sigil: '!', expr: `!prune{selection}${countSuffix}`, consequence: 'commit' };
    if (lower === 'none selected') return { sigil: '.', expr: `.selection${countSuffix}`, consequence: 'close' };
    if (lower === 'loose' || lower === 'word let go') return { sigil: '.', expr: `.{selection}${countSuffix}`, consequence: 'commit', inverse: '=' };
    if (lower.includes('pinned')) return { sigil: '=', expr: `={selection}${countSuffix}`, consequence: 'commit', inverse: '.' };
    if (lower === 'with neighbors' || lower === 'the run between' || lower === 'opposite') {
      return { sigil: '^', expr: `^{selection}${countSuffix}`, consequence: 'cycle' };
    }
    return { sigil: '@', expr: `@selection.${lower.replace(/\s+/g, '_')}${countSuffix}`, consequence: 'commit' };
  }

  if (family === 'more') {
    if (lower === 'names') return { sigil: '=', expr: `=names{…}${countSuffix}`, consequence: 'open' };
    return { sigil: '^', expr: `^+node${countSuffix}`, consequence: 'commit', inverse: '.' };
  }
  if (family === 'fewer') return { sigil: '.', expr: `.-node`, consequence: 'commit', inverse: '^' };
  if (family === 'save') return { sigil: '=', expr: `=save{stage}`, consequence: 'commit' };
  if (family === 'store') {
    if (lower.includes('let go')) return { sigil: '.', expr: `.pins${countSuffix}`, consequence: 'commit' };
    return { sigil: '!', expr: `!${lower.replace(/\s+/g, '_')}${countSuffix}`, consequence: 'commit' };
  }
  if (family === 'transport') {
    if (lower === 'loose positions' || lower.includes('given back')) {
      return { sigil: '.', expr: `.${lower.split(' ')[0]}${countSuffix}`, consequence: 'commit', inverse: '=' };
    }
    if (lower === 'fixed positions') return { sigil: '=', expr: `=positions${countSuffix}`, consequence: 'commit', inverse: '.' };
    if (lower === 'stage mark') return { sigil: '@', expr: `@mark${countSuffix}`, consequence: 'cycle' };
    return { sigil: '~', expr: `~yoink${countSuffix}`, consequence: 'commit' };
  }
  if (family === 'interface') {
    if (lower === 'gestures') return { sigil: '?', expr: `?gestures${countSuffix}`, consequence: 'inspect' };
    if (lower.includes('lens')) return { sigil: '@', expr: `@lens${countSuffix}`, consequence: 'toggle' };
    return { sigil: '.', expr: `.${lower.replace(/\s+/g, '_')}${countSuffix}`, consequence: 'close' };
  }
  if (family === 'reading') {
    return { sigil: '=', expr: `=${lower.replace(/\s+/g, '.')}${countSuffix}`, consequence: 'toggle' };
  }
  if (family === 'forces') {
    if (lower.includes('hand')) return { sigil: '~', expr: `~${lower.replace(/\s+/g, '.')}${countSuffix}`, consequence: 'toggle' };
    return { sigil: '%', expr: `%${lower.replace(/\s+/g, '.')}${countSuffix}`, consequence: input.hasState ? 'toggle' : 'cycle' };
  }
  if (family === 'menu') {
    return { sigil: '#>', expr: `#>tools`, consequence: 'open' };
  }

  return {
    sigil: input.hasState ? '=' : '!',
    expr: `${input.hasState ? '=' : '!'}${lower.replace(/\s+/g, '.')}${countSuffix}`,
    consequence: input.hasState ? 'toggle' : 'commit',
  };
}

/** Format a compact Spw receipt for the `[...]` menu footer or ephemeral note. */
export function formatSpwReceipt(spec: SpwActionSpec, title: string, declined = false): string {
  if (declined) return `~ ${title} · held`;
  return `${spec.expr} · ${title}`;
}

/**
 * Group learned surface/gesture keys into the three spatial branches users
 * master over time: handle (focal square + lens), menu (tiles + [...] rows),
 * and ground (frame + hash + held + stage).
 */
export function summarizeSkillTree(
  totalRegistered: number,
  foundKeys: Iterable<string>,
  allKeys: Iterable<string>,
): { found: number; total: number; branches: SkillBranchSummary[] } {
  const foundSet = new Set(foundKeys);
  const allList = [...allKeys];
  const classify = (key: string): SkillBranchSummary['branch'] => {
    if (key.startsWith('focal:') || key.startsWith('lens:')) return 'handle';
    if (key.startsWith('tile:') || key.startsWith('menu:') || key.startsWith('row:')) return 'menu';
    return 'ground';
  };
  const counts: Record<SkillBranchSummary['branch'], { found: number; total: number }> = {
    handle: { found: 0, total: 0 },
    menu: { found: 0, total: 0 },
    ground: { found: 0, total: 0 },
  };
  for (const key of allList) {
    const branch = classify(key);
    counts[branch].total += 1;
    if (foundSet.has(key)) counts[branch].found += 1;
  }
  const rawBranches: SkillBranchSummary[] = [
    { branch: 'handle', sigil: '@', ...counts.handle },
    { branch: 'menu', sigil: '#>', ...counts.menu },
    { branch: 'ground', sigil: '.', ...counts.ground },
  ];
  const branches = rawBranches.filter(item => item.total > 0);
  return {
    found: foundSet.size,
    total: totalRegistered,
    branches,
  };
}
