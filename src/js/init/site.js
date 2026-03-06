import { ensureSpwashiInterface } from "../spwashi/interface";
import { setSpwashiSite } from "../spwashi/session";
import { setSpwashiItem } from "../spwashi/storage";

function setSite(site) {
  const spwashi = ensureSpwashiInterface();
  setSpwashiSite(site);
  setSpwashiItem('site', site);
  document.body.dataset.siteName = site;
}

export function initSite(site) {
  const spwashi = ensureSpwashiInterface();
  const domain = site || window.location.hostname;
  switch (domain) {
    case 'factshift.com':
      setSite("factshift.com")
      break;
    case 'boon.land':
      setSite("boon.land")
      spwashi.parameters.defaultName = '*';
      break;
    case 'bane.land':
      setSite("bane.land")
      spwashi.parameters.defaultName = '.';
      break;
    case 'bone.land':
      setSite("bone.land")
      spwashi.parameters.defaultName = '#';
      break;
    case 'bonk.land':
      setSite("bonk.land")
      spwashi.parameters.defaultName = '!';
      break;
    case 'honk.land':
      setSite("honk.land")
      spwashi.parameters.defaultName = '*';
      break;
    case 'boof.land':
      setSite("boof.land")
      spwashi.parameters.defaultName = '_';
      break;
    case 'lore.land':
      setSite("lore.land")
      spwashi.parameters.defaultName = '~';
      break;
    case 'spwashi.com':
      setSite("spwashi.com")
      spwashi.parameters.defaultName = 'node';
      break;
    case 'localhost':
    default:
      setSite("localhost")
      spwashi.parameters.defaultName = '[ item ]';
      break;
  }
}
