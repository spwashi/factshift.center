// Async module hooks fallback for Node < 23.5 where module.registerHooks is unavailable.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const STAND_IN = 'stand-in:';
const isFile = path => existsSync(path) && statSync(path).isFile();

export async function resolve(specifier, context, nextResolve) {
  if (!context.parentURL?.startsWith('file:') || /^(node|file):/.test(specifier)) return nextResolve(specifier, context);
  if (!/^[./]/.test(specifier)) return { url: `${STAND_IN}${specifier}?for=${encodeURIComponent(context.parentURL)}`, shortCircuit: true };
  const path = fileURLToPath(new URL(specifier, context.parentURL));
  const end = ['', '.ts', '.js', '/index.ts', '/index.js'].find(each => isFile(path + each));
  return end ? { url: pathToFileURL(path + end).href, shortCircuit: true } : nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url.startsWith(STAND_IN)) {
    const [name, from] = url.slice(STAND_IN.length).split('?for=');
    const asked = readFileSync(fileURLToPath(decodeURIComponent(from)), 'utf8').matchAll(new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*['"]${name}['"]`, 'g'));
    const names = [...asked].flatMap(([, list]) => list.split(',')).map(each => each.trim().split(/\s+as\s+/)[0]).filter(each => each && !each.startsWith('type '));
    return { format: 'module', shortCircuit: true, source: `export default nothing; ${[...new Set(names)].map(each => `export const ${each} = nothing;`).join(' ')}` };
  }
  const loaded = await nextLoad(url, context);
  const text = loaded.source == null ? '' : typeof loaded.source === 'string' ? loaded.source : Buffer.from(loaded.source).toString('utf8');
  return text.includes('import.meta.') ? { ...loaded, source: text.replaceAll('import.meta.glob', '(() => ({}))').replaceAll('import.meta.env', '({})') } : loaded;
}
