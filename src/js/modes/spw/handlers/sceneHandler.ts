import { playScene, pauseScene, resumeScene, stopScene } from "../../../../ts/stage/director";
import { saveFrame, loadFrame, exportFrame } from "../../../../ts/stage/frame";
import type { SpwHandler } from "../types";

export const sceneHandler: SpwHandler = {
  regex:   /^scene\s+(play|pause|resume|stop|save)(?:\s+(.+))?/,
  handler: (_sideEffects, action, arg) => {
    switch (action) {
      case 'play':
        if (arg) void playScene(arg);
        break;
      case 'pause':
        pauseScene();
        break;
      case 'resume':
        resumeScene();
        break;
      case 'stop':
        stopScene();
        break;
      case 'save':
        // save current state as a named frame
        if (arg) saveFrame(arg);
        break;
    }
  }
};

export const frameHandler: SpwHandler = {
  regex:   /^frame\s+(save|load|export)(?:\s+(.+))?/,
  handler: (sideEffects, action, arg) => {
    switch (action) {
      case 'save':
        if (arg) saveFrame(arg);
        break;
      case 'load':
        if (arg) {
          loadFrame(arg);
          sideEffects.physicsChange = true;
        }
        break;
      case 'export': {
        const svg = exportFrame();
        if (svg) {
          sideEffects.valueStrings.push(svg);
          sideEffects.nextDocumentMode = 'spw';
        }
        break;
      }
    }
  }
};
