import { ensureSpwashiInterface } from "../spwashi/interface";
import { setSpwashiSite } from "../spwashi/session";
import { setSpwashiItem } from "../spwashi/storage";
import { getSiteConfig, type DimensionName, type FactshiftSiteName } from "../../ts/domains/config";
import { initializeLayers } from "../../ts/domains/layers";
import { setDimensionalForceStrength } from "../../ts/simulation/dimensional-forces";

function setSite(site: FactshiftSiteName): void {
  setSpwashiSite(site);
  setSpwashiItem('site', site);
  document.body.dataset.siteName = site;
}

function applyDomainCSS(config: ReturnType<typeof getSiteConfig>): void {
  const root = document.documentElement;
  if (config.accentHue !== undefined) {
    root.style.setProperty('--domain-hue', String(config.accentHue));
    root.style.setProperty('--domain-accent', config.accentColor ?? `hsl(${config.accentHue}, 70%, 50%)`);
  }
}

function applyForceProfile(config: ReturnType<typeof getSiteConfig>): void {
  if (!config.defaultForceProfile) return;
  const spwashi = ensureSpwashiInterface();
  const forces = spwashi.parameters.forces;
  const profile = config.defaultForceProfile;
  if (profile.charge !== undefined) forces.charge ??= profile.charge;
  if (profile.velocityDecay !== undefined) forces.velocityDecay ??= profile.velocityDecay;
  if (profile.alphaDecay !== undefined) forces.alphaDecay ??= profile.alphaDecay;
  if (profile.alpha !== undefined) forces.alpha ??= profile.alpha;
  if (profile.alphaTarget !== undefined) forces.alphaTarget ??= profile.alphaTarget;
  if (profile.centerStrength !== undefined) forces.centerStrength ??= profile.centerStrength;
}

export function initSite(site?: string): void {
  const spwashi = ensureSpwashiInterface();
  const hostname = site || window.location.hostname;
  const config = getSiteConfig(hostname);

  setSite(config.site);

  if (config.defaultName !== undefined) {
    spwashi.parameters.defaultName = config.defaultName;
  }

  applyDomainCSS(config);
  applyForceProfile(config);
  initializeLayers(hostname);

  if (config.dimension) {
    setDimensionalForceStrength(config.dimension, 1.0);
  }
}
