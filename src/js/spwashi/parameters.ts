import type {
  FactshiftParameters,
  FactshiftSuperpower,
  FactshiftValues,
} from "../../ts/types/global";
import { getSpwashiState } from "./state";

export function getSpwashiParameters(): FactshiftParameters {
  return getSpwashiState().parameters;
}

export function getSpwashiForces(): FactshiftParameters["forces"] {
  return getSpwashiParameters().forces;
}

export function getSpwashiNodeParameters(): FactshiftParameters["nodes"] {
  return getSpwashiParameters().nodes;
}

export function getSpwashiLinkParameters(): FactshiftParameters["links"] {
  return getSpwashiParameters().links;
}

export function getSpwashiValues(): FactshiftValues {
  return getSpwashiState().values;
}

export function getSpwashiTextValues(): FactshiftValues["text"] {
  return getSpwashiValues().text;
}

export function getSpwashiSuperpower(): FactshiftSuperpower {
  return getSpwashiState().superpower;
}
