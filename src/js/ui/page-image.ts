import {acknowledgeSpwashiLonging} from "../spwashi/callbacks";
import {getSpwashiItem, setSpwashiItem} from "../spwashi/storage";

export function setPageImage(base64: string): HTMLImageElement {
  const img = new Image();
  img.src   = base64;
  setSpwashiItem('parameters.page-image.url', base64);
  return img;
}

export function initPageImage(): void {
  const mainImageContainer = document.querySelector<HTMLElement>('#main-image-container');
  if (!mainImageContainer) {
    acknowledgeSpwashiLonging('wondering about main image container');
    return;
  }
  mainImageContainer.innerHTML = '';
  const url = getSpwashiItem('parameters.page-image.url');
  if (typeof url === 'string' && url) {
    const img = new Image();
    img.src   = url;
    mainImageContainer.appendChild(img);
  }
}
