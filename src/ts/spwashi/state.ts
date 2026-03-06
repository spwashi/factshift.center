import type { FactshiftAppState } from '../types/global'

export function getSpwashiState(): FactshiftAppState {
  return window.spwashi
}

export function assignSpwashiState(
  state: Partial<FactshiftAppState>
): FactshiftAppState {
  return Object.assign(getSpwashiState(), state)
}
