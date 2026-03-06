import type {
  FactshiftIntegrationSurface,
  FactshiftWebSocketSurface,
} from "../../ts/types/global";
import { getSpwashiState } from "./state";

export function getSpwashiIntegration(): FactshiftIntegrationSurface {
  return getSpwashiState().integration;
}

export function assignSpwashiIntegration(
  integration: Partial<FactshiftIntegrationSurface>,
): FactshiftIntegrationSurface {
  return Object.assign(getSpwashiIntegration(), integration);
}

export function getSpwashiWebSocketState(): FactshiftWebSocketSurface {
  const integration = getSpwashiIntegration();
  integration.websocket ??= {};
  return integration.websocket;
}

export function assignSpwashiWebSocketState(
  websocket: Partial<FactshiftWebSocketSurface>,
): FactshiftWebSocketSurface {
  return Object.assign(getSpwashiWebSocketState(), websocket);
}

export function getSpwashiWebSocketContainer(): FactshiftWebSocketSurface["container"] {
  return getSpwashiWebSocketState().container ?? null;
}

export function setSpwashiWebSocketContainer(
  container: FactshiftWebSocketSurface["container"],
): FactshiftWebSocketSurface["container"] {
  const websocket = getSpwashiWebSocketState();
  websocket.container = container ?? null;

  if (container && "ws" in container) {
    websocket.socket = container.ws ?? null;
  }

  return websocket.container;
}

export function getSpwashiSocket(): WebSocket | null {
  const websocket = getSpwashiWebSocketState();
  return websocket.socket ?? getSpwashiWebSocketContainer()?.ws ?? null;
}

export function setSpwashiSocket(socket: WebSocket | null): WebSocket | null {
  getSpwashiWebSocketState().socket = socket ?? null;
  return getSpwashiSocket();
}
