import { applyLineVerb } from "../line-verbs";
import { getNodeStrokeColor } from "../attr/colors";
import { getSpwashiNodeImageHref } from "../../../spwashi/simulation-state";
import { makeCircle, updateCircle } from "../ui/circle";
import { makeImage, updateNodeImage } from "../ui/image";
import { makeRect } from "../ui/rect";
import { makeText, updateNodeTextSvg } from "../ui/text";
import type { NodeEnterSelection, NodeGroupSelection } from "../ui/selection";
import { nodeLabel } from "../attr/label";
import { clip } from "../../../util/fit-text";
import { isAsked } from "../../asked";
import { tieOf } from "../link-confirm";
import type { SimulationElements } from "../../basic";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

type WrapperSelection = SimulationElements["wrapper"];

// A frame's label is cut past this many characters, brackets included.
const FRAME_LABEL_CHARS = 24;

export function updateNodes(
  g: WrapperSelection,
  nodes: FactshiftSimulationNode[],
): void {
  const wrapperSelection = g
      .select('.simulation-nodes')
      .selectAll<SVGGElement, FactshiftSimulationNode>('g.node-group')
      .data(nodes, d => d.id ?? '');

  wrapperSelection.join(enterNodes, updateJoinedNodes, removeNodes)
    .classed('brace-root', d => Boolean(d.braceRoot));
}

function enterNodes(enter: NodeEnterSelection): NodeGroupSelection {
  const outerG = enter.append('g')
    .classed('node-group', true)
    .attr('tabindex', 0)
    .attr('role', 'button')
    .on('keydown.braces', (event: KeyboardEvent, node) => {
      if (event.key !== 'b' || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
      if (applyLineVerb(node, 'turn')) event.preventDefault();
    })
    .attr('aria-label', nodeLabel)
    .attr('data-word-pin', d => (d.wordPin ? '' : null))
    .attr('data-absent', d => (d.absent ? '' : null))
    .attr('data-sown', d => (d.sown === undefined ? null : ''))
    .style('--sown', d => (d.sown === undefined ? null : String(d.sown)))
    .attr('data-node-id', d => d.id ?? null)
    .attr('data-node-kind', d => d.kind ?? null)
    .attr('data-node-form', d => d.form ?? null)
    .attr('data-node-name', d => d.name ?? null);

  const image = outerG.append('g').classed('node-image', true);
  const node = outerG.append('g').classed('node-shape', true);
  const text = outerG.append('g').classed('node-label', true);

  makeImage(image);
  makeCircle(node);
  makeRect(node);
  node.append('text').classed('node-frame-label', true);
  makeText(text);

  return outerG;
}

function nodeTransform(d: FactshiftSimulationNode): string | null {
  const angle = d.angle;
  if (!angle) return null;
  return `rotate(${angle}, ${d.x ?? 0}, ${d.y ?? 0})`;
}

function updateJoinedNodes(outerG: NodeGroupSelection): NodeGroupSelection {
  outerG
    .classed('selected', d => !!d.selected)
    .classed('asked', isAsked)
    .classed('has-image', d => Boolean(getSpwashiNodeImageHref(d)))
    .attr('data-placed', d => (d.placed ? '' : null))
    .attr('data-word-pin', d => (d.wordPin ? '' : null))
    .attr('data-absent', d => (d.absent ? '' : null))
    .attr('data-tie', d => tieOf(d.id))
    .style('--salience', d => (d.salience === undefined ? null : String(d.salience)))
    // A reading's light (physics-shader.ts): how vivid, and warm or cool; shine.scss draws it.
    .style('--vivid', d => (d.vivid === undefined ? null : String(d.vivid)))
    .attr('data-light', d => d.light ?? null)
    .attr('data-node-id', d => d.id ?? null)
    .attr('data-node-kind', d => d.kind ?? null)
    .attr('data-node-form', d => d.form ?? null)
    .attr('data-node-name', d => d.name ?? null)
    .attr('data-node-layer', d => d.layer?.join(' ') ?? null)
    .attr('aria-label', nodeLabel)
    .attr('transform', nodeTransform);

  const update = outerG.select<SVGGElement>('g.node-shape');
  const image = outerG.select<SVGGElement>('g.node-image');
  const text = outerG.select<SVGGElement>('g.node-label');

  updateCircle(update);
  updateNodeTextSvg(text);
  updateNodeImage(image);

  // A node with a [ ] mode wears it as a frame: a square around the circle,
  // labelled with the mode at its top edge. Other nodes keep an empty rect.
  // A long mode is cut like a title, both brackets kept ([careful…observation]),
  // unless the node is selected; a node whose title already says its mode (a
  // question, ?["…"]) sets frameTitle instead.
  const frameHalf = (d: FactshiftSimulationNode): number => (d.r ?? 0) + 12;
  const frameLabel = (d: FactshiftSimulationNode): string => {
    if (!d.frame) return '';
    if (typeof d.frameTitle === 'string') return d.frameTitle;
    const label = `[${d.frame}]`;
    return d.selected ? label : clip(label, FRAME_LABEL_CHARS);
  };
  update
      .select('rect')
      .attr('stroke-width', d => (d.frame ? '1.5px' : '1px'))
      .attr('stroke', d => (d.frame ? null : getNodeStrokeColor(d)))
      .style('stroke', d => (d.frame ? 'var(--accent-color-main)' : null))
      .attr('fill', 'none')
      .attr('width', d => (d.frame ? frameHalf(d) * 2 : 0))
      .attr('height', d => (d.frame ? frameHalf(d) * 2 : 0))
      .attr('x', d => (d.x ?? 0) - (d.frame ? frameHalf(d) : (d.r ?? 0)))
      .attr('y', d => (d.y ?? 0) - (d.frame ? frameHalf(d) : (d.r ?? 0)));
  update
      .select('text.node-frame-label')
      .text(frameLabel)
      .attr('x', d => (d.x ?? 0) - frameHalf(d))
      .attr('y', d => (d.y ?? 0) - frameHalf(d) - 4)
      .style('fill', 'var(--accent-color-main)')
      .attr('font-family', 'monospace')
      .attr('font-size', 12);

  return outerG;
}

function removeNodes(remove: NodeGroupSelection): void {
  remove.remove();
}
