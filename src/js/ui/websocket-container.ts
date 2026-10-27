import { NODE_MANAGER } from '../simulation/nodes/nodes';
import {
  setSpwashiSocket,
  setSpwashiWebSocketContainer,
} from '../spwashi/integration';
import { reinitSpwashi } from '../spwashi/simulation-state';
import { focalPoint, initFocalSquare } from './focal-point';
import type { FactshiftSimulationNode } from "../../ts/types/global";

type WebSocketMode = 'passive' | 'boof' | 'boon' | 'focal';
type MessageType = 'info' | 'success' | 'warning' | 'error';

type ModeHandlerConstructor = new (
  container: SpwashiWebSocketContainer,
) => ModeHandler;

type BoonHonk = {
  description: string
  level: number
  is_active: boolean
};

type BoonMessage = {
  id: string | number
  name: string
  x: number
  y: number
  z: number
  boonhonk: BoonHonk
  image_id?: unknown
};

type BoofMessage = {
  content: string
};

type FocalBounds = {
  x1: number
  y1: number
  x2: number
  y2: number
};

type FocalPointMessage = {
  type: 'focal-point'
  position: {
    x: number
    y: number
  }
  bounds: FocalBounds
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isBoofMessage(data: unknown): data is BoofMessage {
  return isRecord(data) && typeof data.content === 'string';
}

function isBoonHonk(data: unknown): data is BoonHonk {
  return (
    isRecord(data)
    && typeof data.description === 'string'
    && typeof data.level === 'number'
    && typeof data.is_active === 'boolean'
  );
}

function isBoonMessage(data: unknown): data is BoonMessage {
  return (
    isRecord(data)
    && (typeof data.id === 'string' || typeof data.id === 'number')
    && typeof data.name === 'string'
    && typeof data.x === 'number'
    && typeof data.y === 'number'
    && typeof data.z === 'number'
    && isBoonHonk(data.boonhonk)
  );
}

function isFocalPointMessage(data: unknown): data is FocalPointMessage {
  return (
    isRecord(data)
    && data.type === 'focal-point'
    && isRecord(data.position)
    && typeof data.position.x === 'number'
    && typeof data.position.y === 'number'
  );
}

function isWebSocketOpen(socket: WebSocket | null | undefined): socket is WebSocket {
  return !!socket && socket.readyState === WebSocket.OPEN;
}

class ModeHandler {
  container: SpwashiWebSocketContainer;

  constructor(container: SpwashiWebSocketContainer) {
    this.container = container;
  }

  render(): string {
    return '';
  }

  setupEventListeners(): void {}

  handleWebSocketMessage(_data: unknown): void {}

  cleanup(): void {}
}

class BoofModeHandler extends ModeHandler {
  boofInputField: HTMLInputElement | null = null;
  boofButton: HTMLButtonElement | null = null;
  sendBoofMessageBound: (() => void) | null = null;

  render(): string {
    return `
      <div class="input-wrapper">
        <label for="boof-input">Enter Boof Message:</label>
        <input type="text" id="boof-input" class="boof-input" placeholder="Type your message here" />
        <button class="boof-submit">Send Boof</button>
      </div>
    `;
  }

  setupEventListeners(): void {
    this.boofInputField = this.container.shadow.querySelector<HTMLInputElement>('.boof-input');
    this.boofButton = this.container.shadow.querySelector<HTMLButtonElement>('.boof-submit');
    if (!this.boofButton) {
      return;
    }

    this.sendBoofMessageBound = this.sendBoofMessage.bind(this);
    this.boofButton.addEventListener('click', this.sendBoofMessageBound);
  }

  handleWebSocketMessage(data: unknown): void {
    if (!isBoofMessage(data)) {
      return;
    }

    this.container.displayBoof(data);
    this.container.dispatchEvent(new CustomEvent('boof-received', { detail: data }));
  }

  sendBoofMessage(): void {
    const message = this.boofInputField?.value.trim() ?? '';
    if (!message) {
      this.container.displayMessage('Cannot send an empty Boof message', 'warning');
      return;
    }
    if (!isWebSocketOpen(this.container.ws)) {
      this.container.displayMessage('WebSocket is not open', 'warning');
      return;
    }

    this.container.ws.send(message);
    if (this.boofInputField) {
      this.boofInputField.value = '';
    }
    this.container.displayMessage('Boof message sent', 'success');
    this.container.dispatchEvent(
      new CustomEvent('boof-sent', { detail: { content: message } }),
    );
  }

  cleanup(): void {
    if (this.boofButton && this.sendBoofMessageBound) {
      this.boofButton.removeEventListener('click', this.sendBoofMessageBound);
    }
  }
}

class BoonModeHandler extends ModeHandler {
  boonNameField: HTMLInputElement | null = null;
  boonXField: HTMLInputElement | null = null;
  boonYField: HTMLInputElement | null = null;
  boonZField: HTMLInputElement | null = null;
  boonDescriptionField: HTMLInputElement | null = null;
  boonLevelField: HTMLInputElement | null = null;
  boonIsActiveField: HTMLInputElement | null = null;
  boonButton: HTMLButtonElement | null = null;
  sendBoonMessageBound: (() => void) | null = null;

  render(): string {
    const defaultValues = {
      name: 'Default Boon Name',
      x: 0,
      y: 0,
      z: 0,
      description: 'Default description for the boon',
      level: 1,
      isActive: true,
    };

    return `
      <div class="boon-form">
        <h3>Create Boon</h3>
        <section>
          <fieldset>
            <legend>Basic Information</legend>
            <label for="boon-name">Name:</label>
            <input type="text" id="boon-name" class="boon-name" placeholder="Enter name" value="${defaultValues.name}" />
          </fieldset>
          <fieldset>
            <legend>Position</legend>
            <label for="boon-x">X:</label>
            <input type="number" id="boon-x" class="boon-x" placeholder="X-coordinate" value="${defaultValues.x}" />
            <label for="boon-y">Y:</label>
            <input type="number" id="boon-y" class="boon-y" placeholder="Y-coordinate" value="${defaultValues.y}" />
            <label for="boon-z">Z:</label>
            <input type="number" id="boon-z" class="boon-z" placeholder="Z-coordinate" value="${defaultValues.z}" />
          </fieldset>
          <fieldset>
            <legend>Boon Details</legend>
            <label for="boon-description">Description:</label>
            <input type="text" id="boon-description" class="boon-description" placeholder="Describe the boon" value="${defaultValues.description}" />
            <label for="boon-level">Level:</label>
            <input type="number" id="boon-level" class="boon-level" placeholder="Enter level" value="${defaultValues.level}" />
            <label for="boon-is-active">
              <input type="checkbox" id="boon-is-active" class="boon-is-active" ${defaultValues.isActive ? 'checked' : ''} />
              Is Active
            </label>
          </fieldset>
        </section>
        <button class="boon-submit">Send Boon</button>
      </div>
    `;
  }

  setupEventListeners(): void {
    const shadow = this.container.shadow;
    this.boonNameField = shadow.querySelector<HTMLInputElement>('.boon-name');
    this.boonXField = shadow.querySelector<HTMLInputElement>('.boon-x');
    this.boonYField = shadow.querySelector<HTMLInputElement>('.boon-y');
    this.boonZField = shadow.querySelector<HTMLInputElement>('.boon-z');
    this.boonDescriptionField = shadow.querySelector<HTMLInputElement>('.boon-description');
    this.boonLevelField = shadow.querySelector<HTMLInputElement>('.boon-level');
    this.boonIsActiveField = shadow.querySelector<HTMLInputElement>('.boon-is-active');
    this.boonButton = shadow.querySelector<HTMLButtonElement>('.boon-submit');
    if (!this.boonButton) {
      return;
    }

    this.sendBoonMessageBound = this.sendBoonMessage.bind(this);
    this.boonButton.addEventListener('click', this.sendBoonMessageBound);
  }

  handleWebSocketMessage(data: unknown): void {
    if (!isBoonMessage(data)) {
      return;
    }

    this.container.processBoon(data);
    this.container.dispatchEvent(new CustomEvent('boon-received', { detail: data }));
  }

  sendBoonMessage(): void {
    const boon: BoonMessage = {
      id: Date.now(),
      name: this.boonNameField?.value.trim() ?? '',
      x: Number.parseFloat(this.boonXField?.value ?? ''),
      y: Number.parseFloat(this.boonYField?.value ?? ''),
      z: Number.parseFloat(this.boonZField?.value ?? ''),
      boonhonk: {
        description: this.boonDescriptionField?.value.trim() ?? '',
        level: Number.parseInt(this.boonLevelField?.value ?? '', 10),
        is_active: !!this.boonIsActiveField?.checked,
      },
      image_id: null,
    };

    if (
      !boon.name
      || Number.isNaN(boon.x)
      || Number.isNaN(boon.y)
      || Number.isNaN(boon.z)
      || !boon.boonhonk.description
      || Number.isNaN(boon.boonhonk.level)
    ) {
      this.container.displayMessage('Please fill in all Boon fields correctly.', 'warning');
      return;
    }
    if (!isWebSocketOpen(this.container.ws)) {
      this.container.displayMessage('WebSocket is not open', 'warning');
      return;
    }

    this.container.ws.send(JSON.stringify(boon));

    if (this.boonNameField) this.boonNameField.value = '';
    if (this.boonXField) this.boonXField.value = '';
    if (this.boonYField) this.boonYField.value = '';
    if (this.boonZField) this.boonZField.value = '';
    if (this.boonDescriptionField) this.boonDescriptionField.value = '';
    if (this.boonLevelField) this.boonLevelField.value = '';
    if (this.boonIsActiveField) this.boonIsActiveField.checked = false;

    this.container.displayMessage('Boon message sent', 'success');
    this.container.dispatchEvent(new CustomEvent('boon-sent', { detail: boon }));
  }

  cleanup(): void {
    if (this.boonButton && this.sendBoonMessageBound) {
      this.boonButton.removeEventListener('click', this.sendBoonMessageBound);
    }
  }
}

class FocalModeHandler extends ModeHandler {
  focalButton: HTMLButtonElement | null = null;
  setFocalPointBound: (() => void) | null = null;

  render(): string {
    return `
      <button class="focal-submit">Set Focal Point</button>
    `;
  }

  setupEventListeners(): void {
    this.focalButton = this.container.shadow.querySelector<HTMLButtonElement>('.focal-submit');
    if (!this.focalButton) {
      return;
    }

    this.setFocalPointBound = this.setFocalPoint.bind(this);
    this.focalButton.addEventListener('click', this.setFocalPointBound);
    initFocalSquare();
  }

  handleWebSocketMessage(data: unknown): void {
    if (!isFocalPointMessage(data)) {
      return;
    }

    this.container.displayMessage(
      `Focal point updated: ${JSON.stringify(data.position)}`,
    );
    this.container.dispatchEvent(
      new CustomEvent('focal-point-received', { detail: data }),
    );
  }

  setFocalPoint(): void {
    const bounds: FocalBounds = {
      x1: focalPoint.x - 50,
      y1: focalPoint.y - 50,
      x2: focalPoint.x + 50,
      y2: focalPoint.y + 50,
    };

    const focalData: FocalPointMessage = {
      type: 'focal-point',
      position: { x: focalPoint.x, y: focalPoint.y },
      bounds,
    };

    if (!isWebSocketOpen(this.container.ws)) {
      this.container.displayMessage('WebSocket is not open', 'warning');
      return;
    }

    this.container.ws.send(JSON.stringify(focalData));
    this.container.displayMessage(
      `Focal point sent with position (${focalData.position.x}, ${focalData.position.y}) and bounds (${bounds.x1}, ${bounds.y1}, ${bounds.x2}, ${bounds.y2})`,
      'success',
    );
    this.container.dispatchEvent(
      new CustomEvent('focal-point-sent', { detail: focalData }),
    );
  }

  cleanup(): void {
    if (this.focalButton && this.setFocalPointBound) {
      this.focalButton.removeEventListener('click', this.setFocalPointBound);
    }
  }
}

class SpwashiWebSocketContainer extends HTMLElement {
  currentMode: WebSocketMode = 'boof';
  modeHandlers: Partial<Record<WebSocketMode, ModeHandlerConstructor>> = {
    boof: BoofModeHandler,
    boon: BoonModeHandler,
    focal: FocalModeHandler,
  };
  shadow!: ShadowRoot;
  ws: WebSocket | null = null;
  messageContainer: HTMLElement | null = null;
  modeSelector: HTMLSelectElement | null = null;
  currentModeHandler: ModeHandler | null = null;
  handleModeChangeBound: ((event: Event) => void) | null = null;

  constructor() {
    super();
    this.setupWebSocketContainer();
  }

  setupWebSocketContainer(): void {
    this.shadow = this.attachShadow({ mode: 'open' });
    this.render();
    setSpwashiWebSocketContainer(this as HTMLElement & { ws?: WebSocket | null });
  }

  /** The socket opens the first time its panel does; a page load alone opens nothing. */
  connect(): void {
    if (this.ws) return;
    const room = document.getElementById('title-md5')?.textContent?.trim() ?? '';
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    this.ws = new WebSocket(`${protocol}//${window.location.host}/ws/${room}`);
    setSpwashiSocket(this.ws);
    this.setupWebSocket();
  }

  render(): void {
    const template = document.createElement('template');
    template.innerHTML = this.getTemplateHtml();
    this.shadow.innerHTML = '';
    this.shadow.appendChild(template.content.cloneNode(true));

    this.messageContainer = this.shadow.querySelector<HTMLElement>('.response-wrapper');
    this.modeSelector = this.shadow.querySelector<HTMLSelectElement>('.mode-selector select');
    if (this.modeSelector) {
      this.modeSelector.value = this.currentMode;
    }

    if (this.currentModeHandler) {
      this.currentModeHandler.cleanup();
    }

    const ModeHandlerClass = this.modeHandlers[this.currentMode];
    if (ModeHandlerClass) {
      this.currentModeHandler = new ModeHandlerClass(this);
      this.currentModeHandler.setupEventListeners();
    } else {
      this.currentModeHandler = null;
    }

    this.setupEventListeners();
  }

  getTemplateHtml(): string {
    const modes: WebSocketMode[] = ['passive', 'boof', 'boon', 'focal'];
    const optionsHtml = modes
      .map(
        (mode) =>
          `<option value="${mode}" ${this.currentMode === mode ? 'selected' : ''}>${mode.charAt(0).toUpperCase() + mode.slice(1)}</option>`,
      )
      .join('');

    let modeSpecificHtml = '';
    const ModeHandlerClass = this.modeHandlers[this.currentMode];
    if (ModeHandlerClass) {
      modeSpecificHtml = ModeHandlerClass.prototype.render();
    }

    return `
      <style>
        * {
          font-size: 0.9rem;
          box-sizing: border-box;
        }
        input, select, button {
          font-family: var(--font-family, monospace);
        }
        input, select {
          background: var(--form-background, #222);
          color: var(--accent-color-main, #f5deb3);
          padding: 0.5rem;
          margin: 0.5rem 0;
          font-size: 1rem;
          outline: thin solid var(--accent-color-main, #f5deb3);
          width: 100%;
        }
        label {
          display: flex;
          flex-direction: column;
          margin-bottom: 0.5rem;
        }
        fieldset {
          border: 1px solid var(--accent-color-main, #f5deb3);
          padding: 0.5rem;
          margin-bottom: 1rem;
        }
        legend {
          padding: 0 0.5rem;
        }
        .response-wrapper {
          font-size: 0.75rem;
          padding: 1rem;
          max-height: 200px;
          overflow-y: auto;
          background: #111;
          margin-bottom: 1rem;
        }
        .boon-form, .input-wrapper {
          margin-bottom: 1rem;
        }
        .boon-form section {
          display: flex;
          flex-direction: row;
        }
        button {
          padding: 0.5rem 1rem;
          margin: 0.5rem 0;
          background: var(--accent-color-main, #f5deb3);
          color: #fff;
          border: none;
          cursor: pointer;
          width: 100%;
        }
        button:hover {
          background: var(--accent-color-hover, #b6ae9a);
        }
        .mode-selector {
          margin-bottom: 1rem;
        }
        .mode-selector select {
          padding: 0.5rem;
          font-size: 1rem;
        }
        .message.info {
          color: var(--info-color, #00f);
        }
        .message.success {
          color: var(--success-color, #0f0);
        }
        .message.warning {
          color: var(--warning-color, #ff0);
        }
        .message.error {
          color: var(--error-color, #f00);
        }
        .boof-message {
          color: var(--accent-color-main, #f5deb3);
        }
      </style>
      <div class="mode-selector">
        <label>
          Select Mode:
          <select aria-label="Select Mode">
            ${optionsHtml}
          </select>
        </label>
      </div>
      <div class="response-wrapper" aria-live="polite"></div>
      ${modeSpecificHtml}
    `;
  }

  setupWebSocket(): void {
    if (!this.ws) {
      return;
    }

    this.ws.onmessage = (event: MessageEvent<string>) => this.handleWebSocketMessage(event);
    this.ws.onopen = () => {
      this.displayMessage('WebSocket connection opened', 'success');
      this.dispatchEvent(new Event('ws-open'));
    };
    this.ws.onclose = () => {
      this.displayMessage('WebSocket connection closed', 'warning');
      this.dispatchEvent(new Event('ws-close'));
    };
    this.ws.onerror = () => {
      this.displayMessage('WebSocket error', 'error');
      this.dispatchEvent(new Event('ws-error'));
    };
  }

  setupEventListeners(): void {
    if (this.modeSelector && this.handleModeChangeBound) {
      this.modeSelector.removeEventListener('change', this.handleModeChangeBound);
    }
    if (!this.modeSelector) {
      return;
    }

    this.handleModeChangeBound = this.handleModeChange.bind(this);
    this.modeSelector.addEventListener('change', this.handleModeChangeBound);
  }

  handleModeChange(): void {
    this.currentMode = (this.modeSelector?.value as WebSocketMode | undefined) ?? 'passive';
    this.render();
    this.dispatchEvent(
      new CustomEvent('mode-changed', { detail: { mode: this.currentMode } }),
    );
  }

  handleWebSocketMessage(event: MessageEvent<string>): void {
    try {
      const data: unknown = JSON.parse(event.data);

      if (this.currentModeHandler) {
        this.currentModeHandler.handleWebSocketMessage(data);
        return;
      }

      if (isRecord(data) && 'image_id' in data) {
        this.displayMessage(`Received image with ID: ${String(data.image_id)}`);
      } else {
        this.displayMessage(`Received message: ${event.data}`, 'info');
      }
    } catch (error) {
      console.error('Error processing WebSocket message:', error);
      this.displayMessage('Failed to process WebSocket data.', 'error');
    }
  }

  processBoon(boon: BoonMessage): void {
    const node: FactshiftSimulationNode = {
      ...boon,
      fx: boon.x,
      fy: boon.y,
      id: `${boon.id}`,
      callbacks: {
        click: (_event, dataNode) => {
          console.debug('Node clicked:', dataNode);
        },
      },
    };
    NODE_MANAGER.initNodes([node], true);
    reinitSpwashi();

    const boonElement = document.createElement('pre');
    boonElement.textContent = `Boon: ${boon.name}, Position: (${boon.x}, ${boon.y}, ${boon.z}), Description: ${boon.boonhonk.description}, Level: ${boon.boonhonk.level}, Active: ${boon.boonhonk.is_active}`;
    this.messageContainer?.appendChild(boonElement);
    if (this.messageContainer) {
      this.messageContainer.scrollTop = this.messageContainer.scrollHeight;
    }

    this.dispatchEvent(new CustomEvent('boon-processed', { detail: boon }));
  }

  displayBoof(boof: BoofMessage): void {
    const boofElement = document.createElement('div');
    boofElement.textContent = `Boof: ${boof.content}`;
    boofElement.classList.add('boof-message');
    this.messageContainer?.appendChild(boofElement);
    if (this.messageContainer) {
      this.messageContainer.scrollTop = this.messageContainer.scrollHeight;
    }
  }

  displayMessage(message: string, type: MessageType = 'info'): void {
    const messageElement = document.createElement('div');
    messageElement.textContent = message;
    messageElement.classList.add('message', type);
    this.messageContainer?.appendChild(messageElement);
    if (this.messageContainer) {
      this.messageContainer.scrollTop = this.messageContainer.scrollHeight;
    }
  }
}

export function initWebSocketContainer(): void {
  if (!customElements.get('spwashi-websocket-container')) {
    customElements.define('spwashi-websocket-container', SpwashiWebSocketContainer);
  }

  document.getElementById('ws-toggle')?.addEventListener('click', () => {
    const visible = document.body.toggleAttribute('data-ws-visible');
    if (visible) document.querySelector<SpwashiWebSocketContainer>('spwashi-websocket-container')?.connect();
  });
}
