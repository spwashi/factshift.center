import { getNameWord, setVisitNameWord } from "../../../simulation/nodes/data/names";

// ?names=seed: unnamed nodes are seed:0, seed:1, … for this visit (names.ts).
export function names(searchParameters: URLSearchParams) {
  const word = searchParameters.get('names');
  if (word) setVisitNameWord(word);
  return ['names', getNameWord()];
}
