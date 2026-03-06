import { getSpwashiState } from "./state";

export function getSpwashiSession() {
  return getSpwashiState().session;
}

export function getSpwashiSessionState() {
  return getSpwashiSession().state;
}

export function getSpwashiSite() {
  return getSpwashiSession().site;
}

export function setSpwashiSite(site) {
  getSpwashiSession().site = site;
  return site;
}

export function getSpwashiSessionCounter(key = 'i') {
  const sessionState = getSpwashiSessionState();
  sessionState[key] ??= 0;
  return sessionState[key];
}

export function stepSpwashiSessionCounter(key = 'i') {
  const sessionState = getSpwashiSessionState();
  sessionState[key] ??= 0;
  const value = sessionState[key];
  sessionState[key] += 1;
  return value;
}
