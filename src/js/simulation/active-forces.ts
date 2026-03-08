export type ActiveForceName =
  | 'link'
  | 'collide'
  | 'charge'
  | 'center'
  | 'boundingBox';

export const activeForces: Record<ActiveForceName, boolean> = {
  link: true,
  collide: true,
  charge: true,
  center: true,
  boundingBox: false,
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
