import { ensureSpwashiInterface } from "../spwashi/interface";
import { setSpwashiSite } from "../spwashi/session";
import { setSpwashiItem } from "../spwashi/storage";
import { getSiteConfig, type FactshiftSiteName } from "../../ts/domains/config";

function setSite(site: FactshiftSiteName): void {
  setSpwashiSite(site);
  setSpwashiItem('site', site);
  document.body.dataset.siteName = site;
}

export function initSite(site?: string): void {
  const spwashi = ensureSpwashiInterface();
  const config = getSiteConfig(site || window.location.hostname);

  setSite(config.site);

  if (config.defaultName !== undefined) {
    spwashi.parameters.defaultName = config.defaultName;
  }
}
