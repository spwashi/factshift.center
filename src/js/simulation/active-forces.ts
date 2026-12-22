export type ActiveForceName =
  | 'link'
  | 'collide'
  | 'charge'
  | 'center'
  | 'boundingBox'
  // Each body's own law, from its word's mark (local-forces.ts).
  | 'local'
  // Kinship clustering for loose nodes sharing color or operator (cluster-physics.ts).
  | 'cluster';

export const activeForces: Record<ActiveForceName, boolean> = {
  link: true,
  collide: true,
  charge: true,
  center: true,
  boundingBox: true,
  local: true,
  cluster: true,
};

export function toggleForce(forceName: ActiveForceName): boolean {
  activeForces[forceName] = !activeForces[forceName];
  console.log(
    `${forceName} force is now ${activeForces[forceName] ? 'enabled' : 'disabled'}.`,
  );
  return activeForces[forceName];
}

export function isForceEnabled(forceName: ActiveForceName): boolean {
  return activeForces[forceName];
}
