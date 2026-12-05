// A tool's cards fold to their title and state (a <details class="card">), so
// a tall tool shows what it holds at a glance and opens what is wanted. This
// browser keeps what was opened or folded, by card; a card not yet touched
// keeps the fold its markup gives it.
const KEY = 'factshift.folds';

type Folds = Record<string, boolean>;

function readFolds(): Folds {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return kept && typeof kept === 'object' ? kept : {};
  } catch {
    return {};
  }
}

function keepFold(group: string, open: boolean): void {
  const folds = readFolds();
  folds[group] = open;
  try {
    localStorage.setItem(KEY, JSON.stringify(folds));
  } catch {
    // A private window keeps nothing; the card still folds.
  }
}

/** Open a folded card, so its controls can be stepped to or pressed. True when it was folded. */
export function unfoldCard(card: Element | null | undefined): boolean {
  if (!(card instanceof HTMLDetailsElement) || card.open) return false;
  card.open = true;
  return true;
}

export const isFoldedCard = (card: Element): boolean => card instanceof HTMLDetailsElement && !card.open;

export function initCardFolds(root: ParentNode = document): void {
  const folds = readFolds();
  root.querySelectorAll<HTMLDetailsElement>('details.card[data-group]').forEach(card => {
    const group = card.dataset.group ?? '';
    if (group in folds) card.open = Boolean(folds[group]);
    card.addEventListener('toggle', () => keepFold(group, card.open));
  });
}
