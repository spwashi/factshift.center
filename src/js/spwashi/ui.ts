import type {
  FactshiftKeystrokeOption,
  FactshiftUiSurface,
} from "../../ts/types/global";
import { getSpwashiState } from "./state";

export function getSpwashiUi(): FactshiftUiSurface {
  return getSpwashiState().ui;
}

export function assignSpwashiUi(
  uiState: Partial<FactshiftUiSurface>,
): FactshiftUiSurface {
  return Object.assign(getSpwashiUi(), uiState);
}

export function getSpwashiKeystrokeOptions(): FactshiftKeystrokeOption[] {
  return getSpwashiUi().keystrokeOptions;
}

export function setSpwashiKeystrokeOptions(
  options: FactshiftKeystrokeOption[],
): FactshiftKeystrokeOption[] {
  getSpwashiUi().keystrokeOptions = options;
  return options;
}

export function getSpwashiKeystrokeRevealOrder(): number {
  return getSpwashiUi().keystrokeRevealOrder;
}

export function setSpwashiKeystrokeRevealOrder(revealOrder: number): number {
  getSpwashiUi().keystrokeRevealOrder = revealOrder;
  return revealOrder;
}

export function isSpwashiMinimalismEnabled(): boolean {
  return !!getSpwashiUi().minimalism;
}

export function setSpwashiMinimalism(minimalism: boolean): boolean {
  getSpwashiUi().minimalism = !!minimalism;
  return getSpwashiUi().minimalism;
}
