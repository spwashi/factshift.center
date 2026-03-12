import { reinitSpwashi } from "../../../spwashi/simulation-state";
import type { SpwHandler } from "../types";

function getLastRegion() {
  const regions = window.spwashi.regions ?? [];
  return regions[regions.length - 1] ?? null;
}

export const regionHandler: SpwHandler = {
  regex:   /^region\.(friction|gravity|cap|spin|color|title)=(.+)/,
  handler: (sideEffects, key, value) => {
    const region = getLastRegion();
    if (!region) return;

    switch (key) {
      case 'friction':
        region.effects.friction = parseFloat(value);
        break;
      case 'gravity':
        region.effects.gravityStrength = parseFloat(value);
        break;
      case 'cap':
        region.effects.velocityCap = parseFloat(value);
        break;
      case 'spin':
        region.effects.spin = parseFloat(value);
        break;
      case 'color':
        region.effects.colorindex = parseInt(value, 10);
        break;
      case 'title':
        region.title = value;
        break;
    }

    sideEffects.physicsChange = true;
  }
};
