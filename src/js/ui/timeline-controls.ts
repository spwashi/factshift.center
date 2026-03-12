import { playScene, pauseScene, resumeScene, stopScene, isPlaying, getCurrentSceneId } from '../../ts/stage/director';
import { saveFrame } from '../../ts/stage/frame';

export function toggleTimelineControls(): void {
  document.body.toggleAttribute('data-timeline-visible');
}

export function initTimelineControls(): void {
  const section = document.createElement('section');
  section.id = 'timeline-controls';

  section.setAttribute('role', 'toolbar');
  section.setAttribute('aria-label', 'Timeline controls');
  section.dataset.region = 'timeline';

  const buttons: Array<{ label: string; title: string; name: string; action: () => void }> = [
    {
      label: '\u25B6',
      title: 'Play',
      name: 'timeline-play',
      action() {
        const sceneId = getCurrentSceneId();
        if (sceneId) {
          playScene(sceneId);
        } else {
          saveFrame('frame-' + Date.now());
        }
      },
    },
    {
      label: '\u275A\u275A',
      title: 'Pause / Resume',
      name: 'timeline-pause',
      action() {
        if (isPlaying()) {
          pauseScene();
        } else {
          resumeScene();
        }
      },
    },
    {
      label: '\u25A0',
      title: 'Stop',
      name: 'timeline-stop',
      action() {
        stopScene();
      },
    },
    {
      label: '\u25CF',
      title: 'Save frame',
      name: 'timeline-save',
      action() {
        saveFrame('frame-' + Date.now());
      },
    },
  ];

  for (const { label, title, name, action } of buttons) {
    const btn = document.createElement('button');
    btn.textContent = label;
    btn.title = title;
    btn.setAttribute('aria-label', title);
    btn.dataset.action = name;
    btn.addEventListener('click', action);
    section.appendChild(btn);
  }

  document.body.appendChild(section);
}
