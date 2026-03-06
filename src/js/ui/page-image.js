import {acknowledgeSpwashiLonging} from "../spwashi/callbacks";
import {getSpwashiItem, setSpwashiItem} from "../spwashi/storage";

export function setPageImage(base64) {
  const img = new Image();
  img.src   = base64;
  setSpwashiItem('parameters.page-image.url', base64);
  return img;
}

export function initPageImage() {
  const mainImageContainer = document.querySelector('#main-image-container');
  if (!mainImageContainer) {
    acknowledgeSpwashiLonging('wondering about main image container');
    return;
  }
  mainImageContainer.innerHTML = '';
  const url                    = getSpwashiItem('parameters.page-image.url');
  if (url) {
    const img = new Image();
    img.src   = url;
    mainImageContainer.appendChild(img);
  }
}
