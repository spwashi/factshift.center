import { getSpwashiState } from "./state";

export function getSpwashiIntegration() {
  return getSpwashiState().integration;
}

export function assignSpwashiIntegration(integration) {
  return Object.assign(getSpwashiIntegration(), integration);
}

export function getSpwashiWebSocketState() {
  const integration = getSpwashiIntegration();
  integration.websocket ??= {};
  return integration.websocket;
}

export function assignSpwashiWebSocketState(websocket) {
  return Object.assign(getSpwashiWebSocketState(), websocket);
}

export function getSpwashiWebSocketContainer() {
  return getSpwashiWebSocketState().container ?? null;
}

export function setSpwashiWebSocketContainer(container) {
  const websocket = getSpwashiWebSocketState();
  websocket.container = container ?? null;

  if (container && 'ws' in container) {
    websocket.socket = container.ws ?? null;
  }

  return websocket.container;
}

export function getSpwashiSocket() {
  const websocket = getSpwashiWebSocketState();
  return websocket.socket ?? getSpwashiWebSocketContainer()?.ws ?? null;
}

export function setSpwashiSocket(socket) {
  getSpwashiWebSocketState().socket = socket ?? null;
  return getSpwashiSocket();
}
