/** A node's word with its marks and braces taken off: ~water, (water), <water> and (~water) are one identity. */
export const identityOf = (name: unknown): string =>
  String(name ?? '')
    .trim()
    .replace(/^[~?!@*^#&=%$.:]+/, '')
    .replace(/^[[(<{]|[\])>}]$/g, '')
    .replace(/^[~?!@*^#&=%$.>:]+|[~?!@*^#&=%$.>:]+$/g, '')
    .trim()
