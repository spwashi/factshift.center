// Ordinary typing, made a line. Someone who has never met Spw types "soil,
// rain, sun", or a sentence, and each word becomes something to move. What is
// already a line stays as it was typed.
//
// Pure. The reading is the workbench's, as the canvas reads it (open-forms.ts).
import { readLine } from '../../js/modes/spw/open-forms.ts'

/** Lines an empty table offers, one for each thing a line can say: what is in it, what order it goes in, where it happens. */
export const FIRST_LINES = ['garden{soil, rain, sun}', 'song{verse ~> chorus ~> bridge}', 'kitchen{salt, heat, time}(tonight)']

/** A sentence of up to this many words comes apart into them. A longer one stays whole, on one slip. */
const MOST = 14

const SPOKEN = /[\p{L}\p{N}\p{Extended_Pictographic}]/u

/** One word or phrase as a line writes it in a body, quoted when it would read as anything else. A closing ? or ! stays: it is a mark. */
export function asPart(typed: string): string {
  const text = typed.trim().replace(/^[.,;:]+|[.,;:]+$/g, '').trim()
  if (!SPOKEN.test(text)) return ''
  const { whole, parts } = readLine(`{${text}, x}`)
  const said = whole && parts.length === 2 && parts[0].text === text && !/["`]/.test(text)
  return said ? text : `"${text.replace(/["`]/g, '')}"`
}

/** The line a visitor's typing makes: theirs, when it is one already, or their words in a pair of braces. */
export function lineOfWords(typed: string): string {
  const text = typed.trim().replace(/\s+/g, ' ')
  if (!text || readLine(text).whole) return text
  // "a day at the lake: swim, eat, nap": what stands before the colon holds what comes after it.
  const [, head = '', after = text] = /^([^:,;{}()[\]<>]{1,60}):\s+(.+)$/.exec(text) ?? []
  // A list is things beside each other. Sentences, and the words of one, come in an order, and ; says so.
  const list = after.split(/[,;]\s+/)
  const said = list.length > 1 ? list : after.split(/(?<=[.!?])\s+(?=\p{Lu})/u)
  const words = said.length > 1 ? said : after.split(' ')
  const parts = (words.length > MOST ? [after] : words).map(asPart).filter(Boolean)
  const name = head.split(' ').map(word => word.replace(/[^\p{L}\p{N}'_-]/gu, '')).filter(Boolean).join('-')
  const line = parts.length ? `${name}{${parts.join(list.length > 1 ? ', ' : '; ')}}` : name
  return line && readLine(line).whole ? line : `{"${text.replace(/["`]/g, '')}"}`
}
