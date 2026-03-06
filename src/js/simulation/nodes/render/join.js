import { getNodeColor, getNodeStrokeColor } from "../attr/colors.js";
import { makeCircle, updateCircle } from "../ui/circle.js";
import { makeImage, updateNodeImage } from "../ui/image.js";
import { makeRect } from "../ui/rect.js";
import { makeText, updateNodeTextSvg } from "../ui/text.js";

export function updateNodes(g, nodes) {
  const wrapperSelection = g
      .select('.nodes')
      .selectAll('g.wrapper')
      .data(nodes, d => d.id);

  wrapperSelection.join(enterNodes, updateJoinedNodes, removeNodes);
}

function enterNodes(enter) {
  const outerG = enter.append('g').classed('wrapper', true);

  const image = outerG.append('g').classed('image', true);
  const node = outerG.append('g').classed('node', true);
  const text = outerG.append('g').classed('text', true);

  makeImage(image);
  makeCircle(node);
  makeRect(node);
  makeText(text);

  return outerG;
}

function updateJoinedNodes(outerG) {
  const update = outerG.select('g.node');
  const image = outerG.select('g.image');
  const text = outerG.select('g.text');

  updateCircle(update);
  updateNodeTextSvg(text);
  updateNodeImage(image);

  update
      .select('rect')
      .attr('stroke-width', '1px')
      .attr('fill', getNodeColor)
      .attr('stroke', getNodeStrokeColor)
      .attr('fill', 'none')
      .attr('x', d => d.x - d.r)
      .attr('y', d => d.y - d.r);

  return outerG;
}

function removeNodes(remove) {
  remove.select('g.node').remove();
  remove.select('g.text').remove();
  remove.select('g.image').remove();
}
