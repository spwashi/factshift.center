// A tap on a link names it: what the relation says about its two nodes, and
// so why they move as they do. A link drawn by hand can be unlinked here.
import { describeLink, relationOf } from "./relations";
import { getLinkCollection, setLinkCollection } from "./management";
import { reinitSpwashi } from "../../spwashi/simulation-state";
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
  const { width, height } = card.getBoundingClientRect();
  card.style.left = `${Math.min(Math.max(at.x - width / 2, 8), window.innerWidth - width - 8)}px`;
  card.style.top = `${Math.min(Math.max(at.y - height - 14, 8), window.innerHeight - height - 8)}px`;
  setTimeout(() => document.addEventListener('pointerdown', onOutside, true), 0);
}
