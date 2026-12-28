// The canvas in Node, for tests of where a line's words go. Its files import
// each other as Vite resolves them, without an extension, and reach for a
// browser and for packages the test job does not install. So: an extension is
// found, a package's exports do nothing, and the page is there and empty.
//
//   import './canvas.mjs'
//   const { draftAnatomy } = await import('../src/js/modes/spw/line-anatomy.ts')
import * as nodeModule from 'node:module';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const STAND_IN = 'stand-in:';
const isFile = path => existsSync(path) && statSync(path).isFile();

if (typeof nodeModule.registerHooks === 'function') {
  nodeModule.registerHooks({
    resolve(specifier, context, next) {
      if (!context.parentURL?.startsWith('file:') || /^(node|file):/.test(specifier)) return next(specifier, context);
      if (!/^[./]/.test(specifier)) return { url: `${STAND_IN}${specifier}?for=${encodeURIComponent(context.parentURL)}`, shortCircuit: true };
      const path = fileURLToPath(new URL(specifier, context.parentURL));
      const end = ['', '.ts', '.js', '/index.ts', '/index.js'].find(each => isFile(path + each));
      return end ? { url: pathToFileURL(path + end).href, shortCircuit: true } : next(specifier, context);
    },
    load(url, context, next) {
      if (url.startsWith(STAND_IN)) {
        // The names this one file asks the package for.
        const [name, from] = url.slice(STAND_IN.length).split('?for=');
        const asked = readFileSync(fileURLToPath(decodeURIComponent(from)), 'utf8').matchAll(new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*['"]${name}['"]`, 'g'));
        const names = [...asked].flatMap(([, list]) => list.split(',')).map(each => each.trim().split(/\s+as\s+/)[0]).filter(each => each && !each.startsWith('type '));
        return { format: 'module', shortCircuit: true, source: `export default nothing; ${[...new Set(names)].map(each => `export const ${each} = nothing;`).join(' ')}` };
      }
      // What the build writes in: files gathered by name (none), and its own settings.
      const loaded = next(url, context);
      const text = String(loaded.source ?? '');
      return text.includes('import.meta.') ? { ...loaded, source: text.replaceAll('import.meta.glob', '(() => ({}))').replaceAll('import.meta.env', '({})') } : loaded;
    },
  });
} else {
  nodeModule.register('./canvas-hooks.mjs', import.meta.url);
}

/** Called, read or made new, it is itself; as a value it is empty. */
const nothing = new Proxy(function () {}, {
  get: (_, key) => (key === Symbol.toPrimitive ? () => '' : key === Symbol.iterator ? function* () {} : key === 'then' ? undefined : nothing),
  apply: () => nothing,
  construct: () => nothing,
  set: () => true,
});
/** The stage, in pixels: set it before a line is laid out on it. */
export const stage = { width: 1280, height: 860 };

const kept = new Map();
const element = () => ({ dataset: {}, style: nothing, classList: nothing, addEventListener() {}, setAttribute() {}, append() {}, hasAttribute: () => false, getAttribute: () => null, querySelector: () => null, querySelectorAll: () => [] });
const globals = {
  nothing,
  document: { ...element(), body: element(), documentElement: element(), head: element(), createElement: element, createElementNS: element, getElementById: () => null },
  location: new URL('http://127.0.0.1/'),
  localStorage: { getItem: key => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, String(value)), removeItem: key => void kept.delete(key) },
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  getComputedStyle: () => ({ getPropertyValue: () => '' }),
  addEventListener() {},
  window: globalThis,
};
for (const [name, value] of Object.entries(globals)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
Object.defineProperty(globalThis, 'innerWidth', { get: () => stage.width, configurable: true });
Object.defineProperty(globalThis, 'innerHeight', { get: () => stage.height, configurable: true });
