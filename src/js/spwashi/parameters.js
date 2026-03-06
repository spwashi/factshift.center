import { getSpwashiState } from "./state";

export function getSpwashiParameters() {
  return getSpwashiState().parameters;
}

export function getSpwashiForces() {
  return getSpwashiParameters().forces;
}

export function getSpwashiNodeParameters() {
  return getSpwashiParameters().nodes;
}

export function getSpwashiLinkParameters() {
  return getSpwashiParameters().links;
}

export function getSpwashiValues() {
  return getSpwashiState().values;
}

export function getSpwashiTextValues() {
  return getSpwashiValues().text;
}

export function getSpwashiSuperpower() {
  return getSpwashiState().superpower;
}
