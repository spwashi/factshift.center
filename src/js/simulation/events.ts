import { disarmLink } from "./nodes/handling/circle";
import { frameOwnsPointer } from "../ui/frame-refresh";
import { initStagePinch, pinchAteClick } from "./pinch";
import { referenceHoldMs } from "../ui/reference-timing";
import { closeVerbRing, openVerbRing, releaseVerbRing, trackVerbRing } from "./nodes/verb-ring";
import { addEditableNode, openNameEditor, PLACEHOLDER, writeSlot } from "./editable-node";
import { getHeldLine, setHeldLine } from "../modes/spw/held-line";
import { compoundOf, editLine } from "../modes/spw/line-anatomy";
import { drag, zoom } from "d3";

import type { FactshiftSimulationNode } from "../../ts/types/global";

import { assignSpwashiState, ensureSpwashiInterface } from "../spwashi/interface";
import { reinitSpwashi } from "../spwashi/simulation-state";
import { forEachNode } from "./nodes/data/operate";
import { logMainEvent } from "./nodes/handling/log";
import { simulationElements, type SimulationElements } from "./basic";
import {
  beginRectSelection,
  updateRectSelection,
  finishRectSelection,
  beginGroupDrag,
  updateGroupDrag,
  endGroupDrag,
  hitTestSelected,
  getSelectedNodes,
  clearSelection,
  svgPoint,
} from "./selection";
import { quickAddNode } from "./sketch";

const nodeG_offset = {x: 0, y: 0};
const nodeG_transform = {x: 0, y: 0};

// ── rectangle selection + group drag (Alt+drag or bare drag in select mode) ──
// Works in ALL modes — Alt+mousedown starts a selection marquee.
// When selected nodes exist, Alt+click on one starts group drag.

// The canvas's ring: each brace where its container sits as a line reads, top
// to bottom (line-anatomy.ts): { } body below and to the right, ( ) below and
// to the left, < > concept straight below at the end, [ ] mode above, and a
// loose node up and to the right.

const CANVAS_VERBS = [
  { verb: 'mode', label: '[ ]', angle: -90 },
  { verb: 'node', label: 'node', angle: -45 },
  { verb: 'definition', label: '{ }', angle: 45 },
  { verb: 'concept', label: '< >', angle: 90 },
  { verb: 'scene', label: '( )', angle: 135 },
];

/**
 * A container spawned into the held line with a placeholder (·) to fill: a
 * new part in the definition, or a scene, concept or mode where there was
 * none. Its name field opens where it appeared; Escape leaves the · showing,
 * an honest gap. "node" adds a loose node, named in place.
 */
function spawnInLine(verb: string, at: { x: number; y: number }): void {
  if (verb === 'node') {
    addEditableNode(at.x, at.y);
    return;
  }
  const line = getHeldLine() || PLACEHOLDER;
  const prefix = compoundOf(line) ? ['a'] : [];
  let target = '';
  const next = editLine(line, [...prefix, ''], (_target, slots, parts) => {
    if (verb === 'definition') {
      parts.push(PLACEHOLDER);
      target = `part${parts.length - 1}`;
    } else if (verb === 'scene' || verb === 'concept' || verb === 'mode') {
      slots[verb] ||= PLACEHOLDER;
      target = verb;
    }
  });
  if (!target) return;
  setHeldLine(next);
  const nodeId = ['anatomy', ...prefix, target === 'mode' ? 'word' : target].join(':');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const box = document.querySelector(`g.node-group[data-node-id="${CSS.escape(nodeId)}"]`)?.getBoundingClientRect();
    openNameEditor({
      x: box ? box.left + box.width / 2 : at.x,
      y: box ? box.top : at.y,
      label: `Name the new ${verb}`,
      onSettle: (value) => {
        if (value) writeSlot([...prefix, target], value);
      },
    });
  }));
}

type Interaction = 'idle' | 'selecting' | 'group-dragging';
let interaction: Interaction = 'idle';

function initSelectionEvents(svg: SimulationElements["svg"]): void {
  const svgEl = svg.node()!;

  // Double-click on SVG background → create node at position
  svgEl.addEventListener('dblclick', (e: MouseEvent) => {
    // ignore if clicking on a node element
    const target = e.target as Element;
    if (target.closest('g.node-group')) return;

    const pt = svgPoint(svgEl, e.clientX, e.clientY);
    quickAddNode(pt.x, pt.y);
    logMainEvent('sketch:add-node');
  });

  // Two fingers: a node resizes, the stage zooms and pans (pinch.ts).
  initStagePinch(svgEl);

  // A long-press on empty canvas opens the canvas's ring (spawnInLine).
  let pressTimer: ReturnType<typeof setTimeout> | undefined;
  let pressAt = { x: 0, y: 0 };
  let ringFromPress = false;
  const stopPress = () => {
    clearTimeout(pressTimer);
    pressTimer = undefined;
  };
  svgEl.addEventListener('pointerdown', (e: PointerEvent) => {
    if (e.button !== 0 || e.altKey) return;
    if (!e.isPrimary) {
      stopPress();
      return;
    }
    // The frame and drawn objects own their own holds.
    if ((e.target as Element).closest('g.node-group, g.region-group, line, #stage-mark') || frameOwnsPointer(e.pointerId)) return;
    pressAt = { x: e.clientX, y: e.clientY };
    stopPress();
    pressTimer = setTimeout(() => {
      pressTimer = undefined;
      ringFromPress = true;
      openVerbRing('canvas', pressAt, (verb: string) => spawnInLine(verb, pressAt), 'the canvas', { list: CANVAS_VERBS });
      // The same touch may slide to a brace and let go there.
      const follow = (moved: PointerEvent) => trackVerbRing(moved.clientX, moved.clientY);
      const release = (event: Event) => {
        if (event instanceof PointerEvent && event.pointerId !== e.pointerId) return;
        window.removeEventListener('blur', release);
        window.removeEventListener('pointercancel', release, true);
        document.removeEventListener('pointermove', follow);
        window.removeEventListener('pointerup', release, true);
        const verb = event.type === 'pointerup' && releaseVerbRing();
        closeVerbRing();
        if (verb) spawnInLine(verb, pressAt);
      };
      document.addEventListener('pointermove', follow);
      window.addEventListener('pointerup', release, true);
      window.addEventListener('pointercancel', release, true);
      window.addEventListener('blur', release);
    }, referenceHoldMs());
  }, true);
  // Capture, so a handler inside the stage that stops the event cannot hide
  // the press from the stage.
  svgEl.addEventListener('pointermove', (e: PointerEvent) => {
    if (pressTimer && Math.hypot(e.clientX - pressAt.x, e.clientY - pressAt.y) > 8) stopPress();
  }, true);
  window.addEventListener('blur', stopPress);
  window.addEventListener('pointerup', stopPress, true);
  window.addEventListener('pointercancel', stopPress, true);
  svgEl.addEventListener('contextmenu', (e: MouseEvent) => {
    if (!(e.target as Element).closest('g.node-group')) e.preventDefault();
  });

  // A tap on empty canvas clears the selection (Alt keeps it, for the marquee).
  svgEl.addEventListener('click', (e: MouseEvent) => {
    if (ringFromPress) {
      ringFromPress = false;
      return;
    }
    if (e.altKey || pinchAteClick()) return;
    const target = e.target as Element;
    if (target.closest('g.node-group, g.region-group')) return;
    disarmLink(true);
    if (getSelectedNodes().length) clearSelection();
  });

  // Use native listeners so they fire regardless of D3 zoom/drag
  svgEl.addEventListener('mousedown', (e: MouseEvent) => {
    if (!e.altKey) return;
    if (e.button !== 0) return;

    e.preventDefault();
    e.stopPropagation();

    // Alt+click on a selected node → group drag
    if (getSelectedNodes().length > 0 && hitTestSelected(svgEl, e)) {
      interaction = 'group-dragging';
      beginGroupDrag(e, svgEl);
      logMainEvent('group-drag:start');
      return;
    }

    // Alt+drag on empty → rectangle selection
    interaction = 'selecting';
    beginRectSelection(svgEl, e);
    logMainEvent('rect-select:start');
  }, true); // capture phase so it fires before D3

  window.addEventListener('mousemove', (e: MouseEvent) => {
    if (interaction === 'selecting') {
      updateRectSelection(svgEl, e);
    } else if (interaction === 'group-dragging') {
      updateGroupDrag(e, svgEl);
    }
  });

  window.addEventListener('mouseup', (e: MouseEvent) => {
    if (interaction === 'selecting') {
      if (finishRectSelection(svgEl, e)) {
        // A drag that begins and ends on the same node can still fire its click.
        const cancelClick = (click: MouseEvent) => {
          click.preventDefault();
          click.stopImmediatePropagation();
        };
        svgEl.addEventListener('click', cancelClick, { capture: true, once: true });
        setTimeout(() => svgEl.removeEventListener('click', cancelClick, true), 0);
      }
      logMainEvent('rect-select:end');
    } else if (interaction === 'group-dragging') {
      endGroupDrag(e);
      logMainEvent('group-drag:end');
    }
    interaction = 'idle';
  });
}

export function initSvgEvents(svg: SimulationElements["svg"]): void {
  const spwashi = ensureSpwashiInterface();

  // Always enable rectangle selection (Alt+drag)
  initSelectionEvents(svg);

  if (spwashi.parameters.canzoom) {
    // Pinches and a trackpad's pinch belong to pinch.ts (nodes on the stage,
    // the camera from the lens); this keeps factshift.com's shift + scroll,
    // which scales the charge.
    svg
      .call(zoom<SVGSVGElement, unknown>()
              .filter((e) => Boolean(e.shiftKey) && !e.altKey) // let Alt events pass through for selection
              .on("zoom", e => {
                const factor = (e.transform.k - 1) * 10;
                assignSpwashiState({ zoomTransform: { k: factor } });
                if ((e.sourceEvent as MouseEvent | undefined)?.shiftKey) {
                  spwashi.parameters.forces._charge =
                    spwashi.parameters.forces._charge || spwashi.parameters.forces.charge;
                  spwashi.parameters.forces.charge =
                    (spwashi.parameters.forces._charge ?? 0) * factor;
                  reinitSpwashi();
                } else {
                  forEachNode((node: FactshiftSimulationNode) => {
                    node.private ??= {};
                    node.private._r = node.private._r || node.r || 0;
                    node.r = node.private._r * e.transform.k;
                  })
                }
              })
      )
      .on("dblclick.zoom", null)
  } else if (spwashi.parameters.canpan) {
    svg
      .call(drag<SVGSVGElement, unknown>()
              .on('start', (e) => {
                svg.attr("cursor", "grabbing");
                nodeG_offset.x = e.x;
                nodeG_offset.y = e.y;
              })
              .on('drag', (e) => {
                const dx = nodeG_offset.x - e.x;
                const dy = nodeG_offset.y - e.y;

                nodeG_transform.x += dx / 10;
                nodeG_transform.y += dy / 10;

                simulationElements.nodesWrapper.attr("transform", `translate(${nodeG_transform.x}, ${nodeG_transform.y})`);
                simulationElements.edgesWrapper.attr("transform", `translate(${nodeG_transform.x}, ${nodeG_transform.y})`);
              })
              .on('end', (e) => {
                svg.attr("cursor", "grab");
                nodeG_offset.x = e.x;
                nodeG_offset.y = e.y;
              })
      )
  }
}
