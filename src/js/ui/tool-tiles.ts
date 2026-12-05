// A tool's tile, in the tool menu or as the open tool's badge: a tap opens the
// tool, as it always has; a swipe → takes what that tool has primed
// (tool-primed.ts) without opening it. Held, the tile's card names both.
import { attachGestures, gestureKinds, type GestureMap } from './gestures';
import { registerGestureKinds } from './gesture-found';
import { performPrimed, primedAction } from './tool-primed';
import { MODE_LABELS } from '../modes/sigils';

export function attachToolTile(tile: HTMLElement, mode: string): void {
  const map: GestureMap = {
    surface: 'tool tile',
    tap: () => `${MODE_LABELS[mode] ?? mode} tool`,
    swipe: {
      right: { name: () => primedAction(mode).name, act: () => performPrimed(mode) },
    },
  };
  attachGestures(tile, map);
  registerGestureKinds(gestureKinds(map));
}
