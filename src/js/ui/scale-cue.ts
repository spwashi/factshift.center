// Pure cognitive-plane formatting for ephemeral scale, radius, and
// frame-threshold cues (#pinch-said, #lens-zoom, #held-expressions plane chip).
// Replaces bare floats (`34`, `×1.42`) with explicit cognitive plane +
// upcoming frame/body transition (`@node · r=34`, `@stage · ×1.42 -> #>enter`).

export type CognitiveScalePlane = 'node' | 'selection' | 'canvas' | 'body' | 'stage';

export interface ScaleCueInput {
  plane: CognitiveScalePlane;
  radius?: number;
  scale?: number;
  count?: number;
  label?: string;
  action?: string;
  armed?: boolean;
}

export interface FormattedScaleCue {
  planeTag: string;
  text: string;
  armed: boolean;
}

const short = (value: string | undefined, max = 18): string => {
  const clean = (value ?? '').trim().replace(/\s+/g, ' ');
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
};

export function classifyStageThreshold(
  scale: number,
  opts: { targetName?: string; inEnteredFrame?: boolean; parentName?: string } = {},
): { action?: string; armed: boolean } {
  if (opts.targetName && scale >= 1.35) {
    return { action: `#>enter · ${short(opts.targetName)}`, armed: true };
  }
  if (opts.targetName && scale >= 1.16) {
    return { action: `#>keep · ${short(opts.targetName)}`, armed: false };
  }
  if (opts.inEnteredFrame && scale <= 0.65) {
    return { action: `^up · ${short(opts.parentName || 'root')}`, armed: true };
  }
  if (opts.inEnteredFrame && scale <= 0.82) {
    return { action: `^near · ${short(opts.parentName || 'root')}`, armed: false };
  }
  return { armed: false };
}

export function classifyBodyThreshold(
  factor: number,
  opts: { bodyName: string; folded: boolean },
): { action?: string; armed: boolean } {
  const name = short(opts.bodyName, 16) || 'body';
  if (!opts.folded && factor <= 0.68) {
    return { action: `~fold · {${name}}`, armed: true };
  }
  if (opts.folded && factor >= 1.32) {
    return { action: `^open · {${name}}`, armed: true };
  }
  return { armed: false };
}

export function formatScaleCue(input: ScaleCueInput): FormattedScaleCue {
  const name = short(input.label);
  let planeTag = `@${input.plane}`;
  let measure = '';

  switch (input.plane) {
    case 'node':
      planeTag = name ? `@node[${name}]` : '@node';
      measure = `r=${Math.round(input.radius ?? 0)}`;
      break;
    case 'selection':
      planeTag = `@sel[${Math.max(1, input.count ?? 1)}]`;
      measure = `×${(input.scale ?? 1).toFixed(2)}`;
      break;
    case 'canvas':
      planeTag = '@all';
      measure = `×${(input.scale ?? 1).toFixed(2)}`;
      break;
    case 'body':
      planeTag = name ? `{${name}}` : '{body}';
      measure = `×${(input.scale ?? 1).toFixed(2)}`;
      break;
    case 'stage':
      planeTag = name ? `@stage[${name}]` : '@stage';
      measure = `×${(input.scale ?? 1).toFixed(2)}`;
      break;
  }

  const base = `${planeTag} · ${measure}`;
  const text = input.action ? `${base} → ${input.action}` : base;
  return { planeTag, text, armed: Boolean(input.armed) };
}
