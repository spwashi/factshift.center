// The shaders in `.spw/shaders/`, carried into the build as text, the one a
// visit reads under (`?shader=<name>`), and the rules a visit writes: by a run
// of `^node` lines, or by a rule held on the canvas and edited there. No
// shader and no rules is the physics as written.
//
// The visit's rules live here and the address follows them (?rules=, and
// ?reads= while a rule is in hand), written into whichever entry is current,
// so a link reads the same and a step back does not bring back older rules.
import { carryFrames, composeShaders, isEmptyRule, isRuleLine, leadOf, readShader, shadeNodes, turnName, type ShadedNode, type Shader } from '../../../ts/simulation/physics-shader';
import { markColorIndex } from '../../../ts/simulation/expression-palette';
import { stillAsked } from '../../../ts/simulation/operator-physics';

const files = import.meta.glob('../../../../.spw/shaders/*.spw', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/** Every shader by name, read once. The index is a list of them, not one. */
export const SHADERS: ReadonlyMap<string, Shader> = new Map(
  Object.entries(files)
    .map(([path, source]) => [path.split('/').pop()!.replace(/\.spw$/, ''), source] as const)
    .filter(([name]) => name !== 'index')
    .map(([name, source]) => [name, readShader(name, source)]),
);

for (const shader of SHADERS.values()) {
  if (shader.problems.length) console.warn(`[shader] ${shader.name}`, shader.problems);
}

const SHADER = 'shader';
const RULES = 'rules';
const READS = 'reads';
const params = (): URLSearchParams => {
  try {
    return new URLSearchParams(window.location.search);
  } catch {
    return new URLSearchParams();
  }
};

/** The visit's rules, in order, read from the address once. */
let program: string[] | null = null;
/** The line the rule in hand reads, read from the address once. */
let reads: string | null = null;
const programNow = (): string[] => (program ??= (params().get(RULES) ?? '').split('\n').map(line => line.trim()).filter(Boolean));
const readsNow = (): string => (reads ??= params().get(READS) ?? '');

/** Write the rules, and the line a rule in hand reads, into the current entry of the address. */
function writeAddress(): void {
  try {
    const url = new URL(window.location.href);
    if (programNow().length) url.searchParams.set(RULES, programNow().join('\n'));
    else url.searchParams.delete(RULES);
    if (readsNow()) url.searchParams.set(READS, readsNow());
    else url.searchParams.delete(READS);
    history.replaceState(history.state, '', url);
  } catch {
    // The address could not be written; the rules still hold for this visit.
  }
}

let parsed: { source: string; shader: Shader | null } = { source: '', shader: null };

/** The rules a run or a hand wrote, read as one shader. */
export function liveRules(): Shader | null {
  const source = programNow().join('\n');
  if (parsed.source !== source) parsed = { source, shader: source ? readShader('rules', source) : null };
  return parsed.shader;
}

/** The shader the address names, or '' for the physics as written. */
export function physicsName(): string {
  const name = params().get(SHADER) ?? '';
  return SHADERS.has(name) ? name : '';
}

/** The shader this visit reads under: the file the address names (?shader=), then the visit's rules. */
export function activeShader(): Shader | null {
  return composeShaders(SHADERS.get(physicsName()), liveRules());
}

/**
 * Turn to the next physics (as written, then each file in .spw/shaders) and write it into the
 * current entry of the address, as the rules are; the caller draws the held line again.
 * Returns the physics turned to and what it is for.
 */
export function turnPhysics(by: 1 | -1 = 1): { name: string; lead: string } {
  const name = turnName([...SHADERS.keys()], physicsName(), by);
  try {
    const url = new URL(window.location.href);
    if (name) url.searchParams.set(SHADER, name);
    else url.searchParams.delete(SHADER);
    history.replaceState(history.state, '', url);
  } catch {
    // The address could not be written; the next reading is as it was.
  }
  const shader = SHADERS.get(name);
  // As written has no file, so it says nothing more than its name.
  return { name: name || 'as written', lead: shader?.says ? leadOf(shader.says) : '' };
}

/** How many rules the visit holds. */
export const ruleCount = (): number => programNow().length;

/** The visit's rules as written, in order. */
export const rulesNow = (): readonly string[] => programNow();

/** Put other rules in their place; the address follows, and the caller draws what they change. */
export function setRules(rules: readonly string[]): void {
  program = [...rules];
  writeAddress();
}

/** Put every rule down, and the line a rule in hand reads; the address follows. Returns how many there were. */
export function clearRules(): number {
  const count = programNow().length;
  program = [];
  reads = '';
  writeAddress();
  return count;
}

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

/** What the visit's rules are, in a few words, and what of them could not be read. */
export function rulesReceipt(): string {
  const shader = liveRules();
  if (!shader) return 'no rules';
  const read = `${plural(shader.rules.length, 'rule')} · ${shader.rules.map(rule => rule.selector || 'every node').join(', ')}`;
  const problems = shader.problems.length
    ? ` · ${plural(shader.problems.length, 'problem')}: ${shader.problems.map(problem => `${problem.word} ${problem.problem.replace(/_/g, ' ')}`).join(', ')}`
    : '';
  return read + problems;
}

/**
 * Take a run's rule lines (`^node[…]{…}`) out of its source: they become the visit's rules,
 * replacing the last run's, and `^node{}` alone is none. The rest of the run goes on as it was.
 */
export function takeRules(source: string): { rest: string; receipt: string } | null {
  const lines = source.split('\n');
  const taken = lines.map(line => line.trim()).filter(isRuleLine);
  if (!taken.length) return null;
  program = taken.filter(line => !isEmptyRule(line));
  writeAddress();
  return { rest: lines.filter(line => !isRuleLine(line.trim())).join('\n').trim(), receipt: rulesReceipt() };
}

/**
 * The held line changed (held-line.ts, before it is drawn). A rule taken in hand joins the
 * visit's rules, or is found there; an edit of it on the canvas rewrites the rule it was, in
 * place, so the line it reads is read again under it. The line held before a rule is the line
 * it reads; holding anything else puts the rule down, and the rules stay.
 */
export function holdRule(line: string, before: string): void {
  const now = line.trim();
  const was = before.trim();
  if (isRuleLine(now) && !isEmptyRule(now)) {
    const rules = programNow();
    const at = isRuleLine(was) ? rules.indexOf(was) : -1;
    if (at >= 0) rules[at] = now;
    else if (!rules.includes(now)) rules.push(now);
    if (was && !isRuleLine(was)) reads = was;
    else readsNow();
  } else {
    reads = '';
  }
  writeAddress();
}

/** The line a held rule reads below it, or '' when the held line is no rule or reads none. */
export function readingLine(held: string): string {
  return isRuleLine(held) && !isEmptyRule(held) ? readsNow() : '';
}

type Box = { x: number; y: number; w: number; h: number };

/** Read a line's nodes under this visit's shader, painting marks with the canvas palette; frames go with their nodes. */
export function shadeLine(nodes: ShadedNode[], regions: Array<{ id: string; x: number; y: number }>, box: Box): number {
  // A reader who asked for less motion sees heat as light alone (vividOf).
  const { changed, moved } = shadeNodes(nodes, activeShader(), box, markColorIndex, stillAsked());
  carryFrames(regions, moved);
  return changed;
}
