// A tool's tile, in the tool menu or as the open tool's badge: a tap opens the
// tool, as it always has; a swipe → takes what that tool has primed
// (tool-primed.ts) without opening it, and a swipe ← takes back its last
// change (tool-undo.ts), when it has one. Held, the tile's card names them.
import { attachGestures, gestureKinds, type GestureMap } from './gestures';
import { registerGestureKinds } from './gesture-found';
import { performPrimed, primedAction } from './tool-primed';
import { takeBack, takeBackOf } from './tool-undo';

export function attachToolTile(tile: HTMLElement, mode: string): void {
  const map: GestureMap = {
    surface: 'tool tile',
    tap: () => `${mode} tool`,
    swipe: {
      right: { name: () => primedAction(mode).name, act: () => performPrimed(mode) },
      left: {
        name: () => {
          const back = takeBackOf(mode);
          return back ? `take back ${back.name}` : '';
        },
        act: () => takeBack(mode),
      },
    },
  };
  attachGestures(tile, map);
  registerGestureKinds(gestureKinds(map));
}
