import {
  getSpwashiOperatorPriming,
  setSpwashiOperatorPriming,
} from "../../spwashi/editor-state";
import {
  applySpwPrimeScaffold,
  getSpwPrimePreset,
  getSpwPrimePresetByShortcut,
  renderSpwPrimeContext,
} from "../../../ts/spw/session-context";
import type { FactshiftOperatorPriming } from "../../../ts/types/global";

function getSpwParseField():
  | HTMLInputElement
  | HTMLTextAreaElement
  | null {
  return document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    '#spw-parse-field',
  );
}

function renderSpwPrimeButtons(
  prime: FactshiftOperatorPriming | null | undefined,
): void {
  document
    .querySelectorAll<HTMLButtonElement>('[data-spw-prime]')
    .forEach(button => {
      const active = button.dataset.spwPrime === prime?.id;
      button.dataset.active = active ? 'true' : 'false';
      button.setAttribute('aria-pressed', String(active));
    });
}

export function syncSpwPrimeUi(): void {
  const prime = getSpwashiOperatorPriming();
  renderSpwPrimeContext(prime);
  renderSpwPrimeButtons(prime);
}

export function setSpwPrime(
  prime: FactshiftOperatorPriming | null,
): FactshiftOperatorPriming | null {
  const nextPrime = setSpwashiOperatorPriming(prime);
  syncSpwPrimeUi();
  return nextPrime;
}

export function clearSpwPrime(): void {
  setSpwPrime(null);
}

export function primeSpwPrompt(
  primeId: FactshiftOperatorPriming["id"],
): FactshiftOperatorPriming | null {
  const prime = getSpwPrimePreset(primeId);
  const input = getSpwParseField();

  setSpwPrime(prime);

  if (input) {
    applySpwPrimeScaffold(input, prime);
  }

  return prime;
}

export function primeSpwPromptByShortcut(
  shortcut: string,
): FactshiftOperatorPriming | null {
  const prime = getSpwPrimePresetByShortcut(shortcut);
  if (!prime) {
    return null;
  }

  return primeSpwPrompt(prime.id);
}
