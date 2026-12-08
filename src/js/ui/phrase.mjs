/** A noun, and the verbs that can act on it: `arrange[4]{stay, let go}`. */
export function withActs(noun, verbs) {
  return verbs.length ? `${noun}{${verbs.join(", ")}}` : noun;
}

/** One verb on a noun: `charge{-100}`. */
export function withVerb(noun, verb) {
  return `${noun}{${verb}}`;
}
