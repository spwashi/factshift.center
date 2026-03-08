import {
  assignSpwashiMedia,
  playSpwashiSound,
} from "../../../spwashi/media";

function handleSoundEnabler(event: MouseEvent): void {
  const target = event.target;
  if (target instanceof HTMLElement && ['BUTTON', 'A'].includes(target.tagName)) return;
  playSpwashiSound('bonk');
}

export function runEnableSoundsCommand(): void {
  document.body.dataset.sounds = 'on';
  assignSpwashiMedia({
    soundsEnabled: true,
    sounds: {
    bonk: () => new Audio(' /assets/sounds/bonk.mp3'),
    }
  });
  document.addEventListener('click', handleSoundEnabler);
}

export function runDisableSoundsCommand(): void {
  document.body.dataset.sounds = 'off';
  assignSpwashiMedia({
    soundsEnabled: false,
    sounds: {}
  });
  document.removeEventListener('click', handleSoundEnabler);
}
