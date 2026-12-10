export const INERTIA_MODES = /** @type {const} */ (['off', 'role', 'rows', 'columns']);

/** @typedef {(typeof INERTIA_MODES)[number]} InertiaMode */

/** @param {unknown} value @returns {value is InertiaMode} */
export function isInertiaMode(value) {
  return INERTIA_MODES.some(mode => mode === value);
}
