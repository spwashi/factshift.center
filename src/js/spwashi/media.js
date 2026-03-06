import { getSpwashiState } from "./state";

export function getSpwashiMedia() {
  return getSpwashiState().media;
}

export function assignSpwashiMedia(media) {
  return Object.assign(getSpwashiMedia(), media);
}

export function getSpwashiSounds() {
  return getSpwashiMedia().sounds;
}

export function setSpwashiSounds(sounds) {
  getSpwashiMedia().sounds = sounds || {};
  return getSpwashiMedia().sounds;
}

export function areSpwashiSoundsEnabled() {
  return !!getSpwashiMedia().soundsEnabled;
}

export function setSpwashiSoundsEnabled(soundsEnabled) {
  getSpwashiMedia().soundsEnabled = !!soundsEnabled;
  return getSpwashiMedia().soundsEnabled;
}

export function playSpwashiSound(sound) {
  return getSpwashiMedia().playSound(sound);
}
