import { loadParameters } from "../../init/parameters/read";
import { acknowledgeSpwashiLonging, assignSpwashiCallbacks } from "../../spwashi/callbacks";
import { yieldToFlow } from "../../ui/flow-yield";
import { getHeldLine, setHeldLine } from "../spw/held-line";
import { feelWordFor } from "../../ui/physics-params";
import { addressRows } from "./address-words";
import { getSelectedNodes, onSelectionChange } from "../../simulation/selection";
import { selectionMark } from "../mapfilter/selection-words";

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

/** The address as rows of names and words: what a link to this canvas carries. */
function paintHand(): void {
  const hand = document.querySelector<HTMLElement>("[data-role=query-selection]");
  if (!hand) return;
  const text = selectionMark(getSelectedNodes().length);
  if (hand.textContent !== text) hand.textContent = text;
}

function paintAddress(): void {
  const rows = document.querySelector<HTMLElement>('[data-role=address-rows]');
  if (!rows) return;
  const read = addressRows(new URLSearchParams(window.location.search).entries(), {
    feel: feelWordFor,
    tool: mode => mode,
  });
  rows.innerHTML = read.length
    ? read.map(row => `<div><dt>${escape(row.name)}</dt><dd title="${escape(`${row.key}=${row.raw}`)}">${escape(row.said)}</dd></div>`).join('')
    : `<p class="address-none">nothing yet: the held line, the tool open and the feel are written here as you choose them</p>`;
}

function sayAddress(text: string): void {
  const said = document.querySelector<HTMLOutputElement>('[data-role=address-said]');
  if (said) said.textContent = text;
}

function queryFieldElement(): HTMLTextAreaElement | null {
  return document.querySelector<HTMLTextAreaElement>('#query-parameters .query-value');
}

/** Sync the Query Parameters textarea with the current URL search string (`?spw=` etc.). */
export function syncQuerystringMode(): void {
  const element = queryFieldElement();
  if (!element) return;
  const text = [...new URLSearchParams(window.location.search)]
    .map(entry => entry.join('='))
    .join('\n');
  element.value = text;
  element.rows = Math.max(3, text ? text.split('\n').length + 1 : 3);
  paintAddress();
}

export function initializeQuerystringMode(): void {
  const element = queryFieldElement();
  if (!element) {
    acknowledgeSpwashiLonging('wondering about querystring element');
    return;
  }

  syncQuerystringMode();
  paintHand();
  onSelectionChange(paintHand);
  assignSpwashiCallbacks({
    onQueryMode: syncQuerystringMode,
  });

  document.querySelector<HTMLButtonElement>('[data-action=copy-address]')?.addEventListener('click', () => {
    const link = window.location.href;
    const copied = navigator.clipboard?.writeText(link);
    if (!copied) {
      sayAddress(link);
      return;
    }
    copied.then(
      () => sayAddress('link copied'),
      () => sayAddress(link),
    );
  });

  const button = document.querySelector<HTMLButtonElement>('#query-parameters button.query-submit');
  if (!button) {
    acknowledgeSpwashiLonging('wondering about querystring button');
    return;
  }

  button.onclick = (event: MouseEvent) => {
    const pairs = element.value
      .split('\n')
      .map(line => line.trim())
      .filter(Boolean)
      .map((line): [string, string] => {
        const at = line.indexOf('=');
        return at < 0 ? [line, ''] : [line.slice(0, at), line.slice(at + 1)];
      });
    const searchParams = new URLSearchParams(pairs);
    loadParameters(searchParams);
    const nextSpw = searchParams.get('spw')?.trim() ?? '';
    if (nextSpw !== getHeldLine()) {
      setHeldLine(nextSpw, { address: false });
    }
    if (event.shiftKey) {
      window.location.search = searchParams.toString();
      return;
    }
    const url = new URL(window.location.href);
    url.search = searchParams.toString();
    if (url.href !== window.location.href) {
      history.replaceState(history.state, '', url);
    }
    syncQuerystringMode();
    yieldToFlow({
      consequence: 'stage-handoff',
      receipt: nextSpw ? `@query · ${nextSpw.slice(0, 26)}` : '@query · applied',
    });
  };
}
