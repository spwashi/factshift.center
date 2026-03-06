import { getNodeStrokeColor } from "../attr/colors";
import {
  createImageDragBehavior,
  handleImageNodeClick,
} from "../handling/image";

// Main function to create an image node with interactions
export function makeImage(g) {
  const rect = g.append('rect')
      .attr('width', d => window.spwashi.getNodeImageHref(d) ? d.image.r || d.r : 0)
      .attr('height', d => window.spwashi.getNodeImageHref(d) ? d.image.r || d.r : 0)
      .attr('x', d => d.x + d.image.offsetX - d.image.r / 2)
      .attr('y', d => d.y + d.image.offsetY - d.image.r / 2);

  const image = g.append('image')
      .attr('href', window.spwashi.getNodeImageHref)
      .attr('width', d => d.image.r || d.r)
      .attr('height', d => d.image.r || d.r)
      .attr('preserveAspectRatio', 'xMidYMin slice')
      .attr('x', d => d.x + d.image.offsetX)
      .attr('y', d => d.y + d.image.offsetY)
      .attr('stroke', getNodeStrokeColor)
      .attr('stroke-width', 2)
      .call(createImageDragBehavior())
      .on('error', (event, d) => {
        d.image.href = null;
        d.image.r = 0;
      })
      .on('click', handleImageNodeClick);

  return g;
}

// Function to update the node's image attributes
export function updateNodeImage(image) {
  image.select('rect')
      .attr('stroke', 'black')
      .attr('x', d => d.x + d.image.offsetX - d.image.r / 2)
      .attr('y', d => d.y + d.image.offsetY - d.image.r / 2)
      .attr('width', d => window.spwashi.getNodeImageHref(d) ? d.image.r : 0)
      .attr('height', d => window.spwashi.getNodeImageHref(d) ? d.image.r : 0);

  image.select('image')
      .attr('href', window.spwashi.getNodeImageHref)
      .attr('width', d => d.image.r)
      .attr('height', d => d.image.r)
      .attr('x', d => d.x + d.image.offsetX - d.image.r / 2)
      .attr('y', d => d.y + d.image.offsetY - d.image.r / 2);
}
