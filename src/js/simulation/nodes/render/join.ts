import { applyLineVerb } from "../line-verbs";
import { getSpwashiNodeImageHref } from "../../../spwashi/simulation-state";
import { drawDisc, layCast, makeShapes, set } from "../ui/circle";
import { drawImage, makeImage } from "../ui/image";
import { drawFigure, holdOf, layPaper } from "../ui/paper";
import { drawText, makeText, showsWhole } from "../ui/text";
import type { NodeEnterSelection, NodeGroupSelection } from "../ui/selection";
import { headFigure, keepPaper, paperFor, titleRows } from "../attr/paper";
import { nodeLabel } from "../attr/label";
import { figureOf } from "../../../../ts/simulation/view/marks";
import { isLooseWord, isSubject, lookOf, markLook, sheetOf, slipCut } from "../../../../ts/simulation/view/slip";
import { isAsked } from "../../asked";
import { shareDatum } from "../../../util/bound-datum";
import { tieOf } from "../link-confirm";
import type { SimulationElements } from "../../basic";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

type WrapperSelection = SimulationElements["wrapper"];

export function updateNodes(
  g: WrapperSelection,
  nodes: FactshiftSimulationNode[],
): void {
  g.select('.simulation-nodes')
      .selectAll<SVGGElement, FactshiftSimulationNode>('g.node-group')
      .data(nodes, d => d.id ?? '')
      .join(enterNodes, update => update, exit => exit.remove())
      .each(drawNode);
}

function enterNodes(enter: NodeEnterSelection): NodeGroupSelection {
  const outerG = enter.append('g')
    .classed('node-group', true)
    .attr('tabindex', 0)
    .attr('role', 'button')
    .on('keydown.braces', (event: KeyboardEvent, node) => {
      if (event.key !== 'b' || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
      if (applyLineVerb(node, 'turn')) event.preventDefault();
    });

  makeShapes(outerG.append('g').classed('node-shape', true));
  makeImage(outerG.append('g').classed('node-image', true));
  makeText(outerG.append('g').classed('node-label', true));

  return outerG;
}

// What each group last drew. A tick that only moves a node writes one
// transform; its shape and its words are drawn again when they change.
interface Drawing { of?: FactshiftSimulationNode; place: string; dress: string }
const drawings = new WeakMap<SVGGElement, Drawing>();
const near = (value: number | undefined): number => Math.round((value ?? 0) * 20) / 20;

function drawNode(this: SVGGElement, node: FactshiftSimulationNode): void {
  let last = drawings.get(this);
  if (!last) drawings.set(this, last = { place: '', dress: '' });
  const place = `translate(${near(node.x)} ${near(node.y)})${node.angle ? ` rotate(${near(node.angle)})` : ''}`;
  if (place !== last.place) this.setAttribute('transform', last.place = place);
  const dress = dressOf(node);
  if (last.of !== node) shareDatum(this, node);
  if (last.of !== node || dress !== last.dress) {
    last.of = node;
    last.dress = dress;
    drawDress(this, node);
  }
}

/** Everything a node's drawing is made from, but where it is. */
function dressOf(node: FactshiftSimulationNode): string {
  const { text, wrap, image } = node;
  return [
    node.id, node.kind, node.form, node.name, node.caption, node.r, node.frame, node.selected, node.braceRoot, node.rides?.edge,
    node.colorindex, node.color, node.stroke, node.strokeWidth, node.salience, node.weight, markLook(), slipCut(), node.vivid, node.light, node.layer, node.url,
    node.placed, node.wordPin, node.absent, node.sown, isAsked(node), tieOf(node.id), showsWhole(node), getSpwashiNodeImageHref(node),
    node.set, text?.fontSize, text?.fx, text?.fy, text?.color, wrap?.chars, wrap?.lines, image?.ratio, image?.side,
  ].join('\u0001');
}

function drawDress(group: SVGGElement, node: FactshiftSimulationNode): void {
  const look = lookOf(node);
  const whole = showsWhole(node);
  const paper = paperFor(node, whole);
  const mark = look === 'tab' ? figureOf(node.name) : undefined;
  keepPaper(node, paper);

  group.classList.toggle('selected', Boolean(node.selected));
  group.classList.toggle('asked', isAsked(node));
  group.classList.toggle('has-image', Boolean(paper.print));
  group.classList.toggle('brace-root', Boolean(node.braceRoot));
  set(group, 'data-look', look);
  set(group, 'data-subject', isSubject(node) ? '' : null);
  set(group, 'data-mark', mark?.ink);
  const head = look === 'slip' ? headFigure(node, titleRows(node, whole)) : null;
  set(group, 'data-head', head ? figureOf(head.sigil)?.ink : null);
  // A loose word is always where it was put; the ring is for a word away from its seat.
  set(group, 'data-placed', node.placed && !isLooseWord(node) ? '' : null);
  set(group, 'data-word-pin', node.wordPin ? '' : null);
  set(group, 'data-absent', node.absent ? '' : null);
  set(group, 'data-tie', tieOf(node.id));
  set(group, 'data-sown', node.sown === undefined ? null : '');
  // A reading's light (physics-shader.ts): how vivid, and warm or cool; shine.scss draws it.
  set(group, 'data-light', node.light);
  set(group, 'data-node-id', node.id === undefined ? null : String(node.id));
  set(group, 'data-node-kind', node.kind);
  set(group, 'data-node-form', node.form);
  set(group, 'data-node-name', node.name);
  set(group, 'data-node-layer', node.layer?.join(' '));
  set(group, 'aria-label', nodeLabel(node));
  for (const [name, value] of [['--sown', node.sown], ['--salience', node.salience], ['--weight', node.weight], ['--vivid', node.vivid]] as const) {
    if (value === undefined) group.style.removeProperty(name);
    else group.style.setProperty(name, String(value));
  }

  const [shape, image, label] = group.children as unknown as SVGGElement[];
  const [cast, disc, sheet] = shape.children as unknown as [SVGRectElement, SVGCircleElement, SVGRectElement];
  const r = node.r ?? 1;
  if (look === 'disc') layCast(cast, 2 * r, 2 * r, r);
  else layCast(cast, sheetOf(paper).w, paper.h, 3, sheetOf(paper).x);
  // Keep the original slip as the hit area, even for round optical/glass words.
  if (look === 'slip') {
    const bead = Math.min(paper.h, paper.w) * 0.48;
    group.style.setProperty('--bead', bead + 'px');
    group.style.setProperty('--disc-r', Math.max(20, Math.min(paper.h * 0.62, paper.w * 0.44)) + 'px');
  }
  drawDisc(disc, node);
  layPaper(sheet, look === 'disc' ? { w: 0, h: 0 } : look === 'tab' ? holdOf(paper, node.rides?.edge) : paper, node);
  drawFigure(shape, node, look, paper, head);
  drawText(label, node, look, paper);
  drawImage(image, node, paper);
}
