import type { FactshiftMediaSurface } from "../../ts/types/global";
import { getSpwashiState } from "./state";

export function getSpwashiMedia(): FactshiftMediaSurface {
  return getSpwashiState().media;
}

export function assignSpwashiMedia(
  media: Partial<FactshiftMediaSurface>,
): FactshiftMediaSurface {
  return Object.assign(getSpwashiMedia(), media);
}

export function getSpwashiSounds(): FactshiftMediaSurface["sounds"] {
  return getSpwashiMedia().sounds;
}

export function setSpwashiSounds(
  sounds: FactshiftMediaSurface["sounds"],
): FactshiftMediaSurface["sounds"] {
  getSpwashiMedia().sounds = sounds;
  return getSpwashiMedia().sounds;
}

export function areSpwashiSoundsEnabled(): boolean {
  return !!getSpwashiMedia().soundsEnabled;
}

export function setSpwashiSoundsEnabled(soundsEnabled: boolean): boolean {
  getSpwashiMedia().soundsEnabled = !!soundsEnabled;
  return getSpwashiMedia().soundsEnabled;
}

export function playSpwashiSound(sound: string): void {
  return getSpwashiMedia().playSound(sound);
}
