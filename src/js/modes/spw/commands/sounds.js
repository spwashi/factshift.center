import {
  assignSpwashiMedia,
  playSpwashiSound,
} from "../../../spwashi/media";

function handleSoundEnabler(e) {
  if (['BUTTON', 'A'].includes(e.target.tagName)) return;
  playSpwashiSound('bonk');
}

export function runEnableSoundsCommand() {
  document.body.dataset.sounds = 'on';
  assignSpwashiMedia({
    soundsEnabled: true,
    sounds: {
    bonk: () => new Audio(' /assets/sounds/bonk.mp3'),
    }
  });
  document.addEventListener('click', handleSoundEnabler);
}

export function runDisableSoundsCommand() {
  document.body.dataset.sounds = 'off';
  assignSpwashiMedia({
    soundsEnabled: false,
    sounds: {}
  });
  document.removeEventListener('click', handleSoundEnabler);
}
