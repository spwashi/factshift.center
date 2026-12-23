// A tap on a link names it: what the relation says about its two nodes, and
// so why they move as they do. A link drawn by hand can be unlinked here.
import { describeLink, relationOf } from "./relations";
import { getLinkCollection, setLinkCollection } from "./management";
import { reinitSpwashi } from "../../spwashi/simulation-state";
import { standBeside } from "../camera";
import type { FactshiftSimulationLink } from "../../../ts/types/global";

let card: HTMLElement | null = null;

function onOutside(event: PointerEvent): void {
  if (card && !card.contains(event.target as Node)) closeLinkCard();
}

export function closeLinkCard(): void {
  document.removeEventListener('pointerdown', onOutside, true);
  card?.remove();
  card = null;
}

export function openLinkCard(link: FactshiftSimulationLink, at: { x: number; y: number }): void {
  closeLinkCard();
  card = document.body.appendChild(document.createElement('div'));
  card.id = 'link-card';
  card.setAttribute('role', 'status');
  card.dataset.relation = relationOf(link);
  const text = card.appendChild(document.createElement('span'));
  text.textContent = describeLink(link);
  if (relationOf(link) === 'drawn') {
    const unlink = card.appendChild(document.createElement('button'));
    unlink.type = 'button';
    unlink.textContent = 'unlink';
    unlink.addEventListener('click', () => {
      setLinkCollection(getLinkCollection().filter(each => each !== link));
      closeLinkCard();
      reinitSpwashi();
    });
  }
  standBeside(card, { ...at, width: 0, height: 0 });
  setTimeout(() => document.addEventListener('pointerdown', onOutside, true), 0);
}
