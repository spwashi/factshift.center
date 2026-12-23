// Who a rule is for, from one word outward: the word itself, every word that
// begins with its mark, every word with its part in the line, everything. Each
// step is a selector a rule can say (physics-shader.ts), so whoever says "and
// everyone like it" has written a rule.
import { bareName, isEmptyRule, isRuleLine, leadingMarkOf, readShader, roleOf, ruleMatches, type ShadedNode, type ShaderRule } from './physics-shader.ts'

export interface Rung {
  /** What a rule puts in its brackets: `"soil"`, `~`, `part`, or nothing for everything. */
  selector: string
  says: string
  /** Who that is, among the words there are. */
  ids: string[]
}

const ROLE_SAYS: Readonly<Record<string, string>> = { word: 'each line\'s word', literal: 'every quotation' }

/** `^node[~]{ =cloth[violet] }`: one term, for those a selector names. */
export const ruleOf = (selector: string, term: string): string => `^node${selector ? `[${selector}]` : ''}{ ${term} }`

/** What a rule has in its brackets, as written. */
export const selectorOf = (rule: string): string => rule.trim().match(/^\^node(?:\[([^\]]*)\])?\{/)?.[1]?.trim() ?? ''

/** A selector as a rule reads it, or null when a rule cannot say it. */
function readSelector(selector: string): ShaderRule | null {
  const line = ruleOf(selector, '%scale[1]')
  const { rules, problems } = readShader('', line)
  return isRuleLine(line) && rules.length === 1 && !problems.length ? rules[0] : null
}

/**
 * The steps outward from a word, each one that a rule can say, that reads this
 * word, and that reaches someone the step before it does not.
 */
export function reachOf(node: ShadedNode, nodes: readonly ShadedNode[]): Rung[] {
  const mark = leadingMarkOf(node.mark ?? String(node.name ?? ''))
  const role = roleOf(node)
  const name = bareName(node.name)
  const steps: Array<[selector: string, says: string]> = [
    [`"${name}"`, name],
    ...(mark ? [[mark, `every ${mark}`] as [string, string]] : []),
    ...(role ? [[role, ROLE_SAYS[role] ?? `every ${role}`] as [string, string]] : []),
    ['', 'everything'],
  ]
  const rungs: Rung[] = []
  for (const [selector, says] of steps) {
    const rule = readSelector(selector)
    if (!rule || !ruleMatches(rule, node)) continue
    const ids = nodes.filter(each => ruleMatches(rule, each)).map(each => String(each.id))
    const last = rungs[rungs.length - 1]
    if (!last || ids.some(id => !last.ids.includes(id))) rungs.push({ selector, says, ids })
  }
  return rungs
}

/** Who a selector reads, in the fewest words: `~` for each word that begins with one, `part`, `all`, and nothing when it names its word. */
export function whoReads(selector: string): string {
  const rule = readSelector(selector)
  return selector ? [...(rule?.marks ?? []), ...(rule?.roles ?? [])].join(' ') : 'all'
}

/** The last of some rules that says a term of this word, as written: the one it wears. */
export function ruleFor(rules: readonly string[], term: keyof ShaderRule['values'], node: ShadedNode): string | null {
  for (const rule of [...rules].reverse()) {
    if (readShader('', rule).rules.some(read => read.values[term] !== undefined && ruleMatches(read, node))) return rule
  }
  return null
}

/** A rule without one of its terms, or '' when it said nothing else. */
export function withoutTerm(rule: string, term: string): string {
  const left = rule.trim().replace(new RegExp(`,?\\s*[%=]${term}\\[[^\\]]*\\]`, 'g'), '').replace(/\{\s*,?\s*/, '{ ').replace(/\s*\}$/, ' }')
  return isEmptyRule(left) ? '' : left
}

/**
 * The rules with one term said anew. It is taken out of every rule for the
 * selectors named, which are this word's steps up to the one it is said for,
 * and written last, where it wins; null only takes it out.
 */
export function sayTerm(rules: readonly string[], term: string, selectors: readonly string[], rule: string | null): string[] {
  const kept = rules.map(each => (selectors.includes(selectorOf(each)) ? withoutTerm(each, term) : each)).filter(Boolean)
  return rule ? [...kept, rule] : kept
}
