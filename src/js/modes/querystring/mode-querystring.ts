import {loadParameters} from "../../init/parameters/read";
import { acknowledgeSpwashiLonging } from "../../spwashi/callbacks";

export function initializeQuerystringMode(): void {
  const element = document.querySelector<HTMLTextAreaElement>('#query-parameters .query-value');
  if (!element) {
    acknowledgeSpwashiLonging('wondering about querystring element');
    return;
  }

  const text = [...new URLSearchParams(window.location.search)]
    .map(entry => entry.join('='))
    .join('\n');
  element.innerHTML = text;
  element.rows = text.split('\n').length + 1;

  const button = document.querySelector<HTMLButtonElement>('#query-parameters button.query-submit');
  if (!button) {
    acknowledgeSpwashiLonging('wondering about querystring button');
    return;
  }

  button.onclick = (event: MouseEvent) => {
    const searchParams = new URLSearchParams(
      element.value
        .split('\n')
        .filter(Boolean)
        .map(line => line.split('=')),
    );
    loadParameters(searchParams);
    if (event.shiftKey) {
      window.location.search = searchParams.toString();
    }
  };
}
