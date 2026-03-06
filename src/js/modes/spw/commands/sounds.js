import { assignSpwashiState } from "../../../spwashi/interface";

function handleSoundEnabler(e) {
  if (['BUTTON', 'A'].includes(e.target.tagName)) return;
  window.spwashi.playSound('bonk');
}

export function runEnableSoundsCommand() {
  document.body.dataset.sounds = 'on';
  assignSpwashiState({
    soundsEnabled: true,
    sounds: {
    bonk: () => new Audio(' /assets/sounds/bonk.mp3'),
    }
  });
  document.addEventListener('click', handleSoundEnabler);
}

export function runDisableSoundsCommand() {
  document.body.dataset.sounds = 'off';
  assignSpwashiState({
    soundsEnabled: false,
    sounds: {}
  });
  document.removeEventListener('click', handleSoundEnabler);
}
