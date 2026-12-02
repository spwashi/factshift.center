import { loadParameters } from "../../init/parameters/read";
import { acknowledgeSpwashiLonging, assignSpwashiCallbacks } from "../../spwashi/callbacks";
import { yieldToFlow } from "../../ui/flow-yield";
import { getHeldLine, setHeldLine } from "../spw/held-line";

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
}

export function initializeQuerystringMode(): void {
  const element = queryFieldElement();
  if (!element) {
    acknowledgeSpwashiLonging('wondering about querystring element');
    return;
  }

  syncQuerystringMode();
  assignSpwashiCallbacks({
    onQueryMode: syncQuerystringMode,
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
