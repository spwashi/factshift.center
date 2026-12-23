// How much each word of a line weighs, from what was written and nothing else:
// a word weighs one, and more for each part it holds, however deep, for every
// other time the line says it, and for a * before it (value: "mark what carries
// weight here"). A rule's %salience scales what the line gives it.
//
// The canvas draws it as how solid the word's slip is (aspects/paper.scss): a
// word said once and holding nothing is hardly more than its letters.
import type { FactshiftSimulationNode } from '../../types/global'
import { roleOf } from './slip.ts'

type Weighed = Pick<FactshiftSimulationNode, 'id' | 'name' | 'kind' | 'mark' | 'salience'>

const HELD = 0.6
const AGAIN = 1.2
const VALUED = 2

const pathOf = (node: Weighed): string => String(node.id ?? '').replace(/:word$/, '')
/** A name without the marks and brackets round it, as it would be said. */
const bareName = (node: Weighed): string => String(node.name ?? '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase()

/** Each word's share, 0 for one that weighs only itself and nearer 1 the more it holds and is said. */
export function weigh(nodes: readonly Weighed[]): number[] {
  const words = nodes.map(node => (['word', 'part', 'scene', 'concept'].includes(roleOf(node.kind)) ? node : null))
  const said = new Map<string, number>()
  const held = new Map<string, number>()
  for (const node of words) {
    if (!node) continue
    const name = bareName(node)
    if (name) said.set(name, (said.get(name) ?? 0) + 1)
    const path = pathOf(node)
    for (let at = path.lastIndexOf(':part'); at > 0; at = path.lastIndexOf(':part', at - 1)) {
      const owner = path.slice(0, at)
      held.set(owner, (held.get(owner) ?? 0) + 1)
    }
  }
  return words.map(node => {
    if (!node) return 0
    const starred = String(node.mark ?? '').includes('*') || /^[^\p{L}\p{N}]*\*/u.test(String(node.name ?? ''))
    const more = HELD * (held.get(pathOf(node)) ?? 0) + AGAIN * Math.max(0, (said.get(bareName(node)) ?? 1) - 1) + (starred ? VALUED : 0)
    const share = more / (more + 3)
    // A rule scales it from a little above nothing, so a word that weighs only itself can be made to show too.
    return Math.round(Math.max(0, Math.min(1, (share + 0.2) * (node.salience ?? 1) - 0.2)) * 100) / 100
  })
}
