// Local Spw directory tree, paste classifier, inline-comment-safe parser,
// and on-demand reference crawler for factshift.center.
//
// Keeps a lightweight browser-local tree (`factshift.spw-tree`) seeded with the
// structural hubs of spwashi.com/.spw so pasted spw.quest snippets, .spw files,
// and `~"..."` links resolve relative directories, expand linked concepts into
// memory, and remain inspectable from both the corner plane and edge scrubs.

import { parse } from '../../vendor/spw-reader/reader.min.js';

export type SpwInputKind =
  | 'canvas-json'
  | 'spw-url'
  | 'spw-script'
  | 'spw-snippet'
  | 'prose-or-prompt';

export interface SpwReference {
  alias?: string;
  rawPath: string;
  resolvedPath: string;
  fragment?: string;
  line: string;
}

export interface SpwInspection {
  kind: SpwInputKind;
  expressions: string[];
  frames: string[];
  tags: string[];
  references: SpwReference[];
}

export interface SpwTreeNode {
  path: string;
  name: string;
  dir: string;
  kind: 'dir' | 'file';
  origin: 'seed' | 'pasted' | 'crawled' | 'linked';
  source: string;
  frames: string[];
  refs: string[];
  updatedAt: number;
}

export interface SpwCrawlResult {
  ok: boolean;
  status: 'cached' | 'crawled' | 'stub' | 'error';
  path: string;
  node: SpwTreeNode;
  addedRefs: number;
  message: string;
}

const STORAGE_KEY = 'factshift.spw-tree.v1';
const DEFAULT_DIR = '/.spw';
const MAX_NODES = 64;

// Comments are cut where the reader says a comment is, not by a rule of our
// own. A # span the reader tokenizes as a mark, a particle or a name (#!aim,
// #:pipeline, #>name, #index{…}) stays; only its COMMENT tokens (a # with a
// space after it, as of the reader in vendor/spw-reader) are removed. This
// follows the parser; whether a # after a space ought to be a comment is still
// an open question in the language, and this does not answer it.
const READER = { eventPolicy: 'none' } as const;

// The tree's readers each cut the same source in turn (a paste is split, its
// references read, its statements listed), so the last cut is kept and a
// second reader of the same text costs nothing.
let lastSource = '';
let lastCut = '';

/** The source with every span the reader tokenizes as a comment removed, line breaks kept. */
export function stripSpwComments(text: string): string {
  const source = String(text ?? '');
  // The reader's comments start with a # or a //; a source with neither has none.
  if (!source.includes('#') && !source.includes('//')) return source;
  if (source === lastSource) return lastCut;
  const cut = cutComments(source);
  lastSource = source;
  lastCut = cut;
  return cut;
}

function cutComments(source: string): string {
  let result: ReturnType<typeof parse>;
  try {
    result = parse(source, READER);
  } catch {
    return source;
  }
  let out = '';
  let at = 0;
  for (const token of result.tokens) {
    if (token.type !== 'COMMENT') continue;
    out += source.slice(at, token.span.start.offset);
    at = token.span.end.offset;
  }
  if (at === 0) return source;
  out += source.slice(at);
  // A cut leaves the space before the comment; trim each line's end, as the old cutter did.
  return out.split('\n').map((line) => line.trimEnd()).join('\n');
}

/** One line with its comments removed. Prefer stripSpwComments on a whole source, so a line is read in its context. */
export function stripSpwInlineComment(line: string): string {
  return stripSpwComments(line).trimEnd();
}

/** Split source text into top-level Spw expressions while stripping comments and tracking nested braces/quotes. */
export function parseSpwExpressions(text: string): string[] {
  const out: string[] = [];
  let buf: string[] = [];
  let depth = 0;
  let quote: '"' | '`' | null = null;

  for (const rawLine of stripSpwComments(text).split('\n')) {
    const stripped: string = rawLine;
    const trimmed = stripped.trim();
    if (!buf.length && (!trimmed || trimmed.startsWith('//') || /^#(\s|$)/.test(trimmed))) continue;
    buf.push(stripped);

    let escaped = false;
    for (let i = 0; i < stripped.length; i += 1) {
      const ch = stripped[i];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === '\\' && quote !== null) {
        escaped = true;
        continue;
      }
      if (quote !== null) {
        if (ch === quote) quote = null;
        continue;
      }
      if (ch === '"' || ch === '`') quote = ch;
      else if (ch === '{' || ch === '(' || ch === '[') depth += 1;
      else if ((ch === '}' || ch === ')' || ch === ']') && depth > 0) depth -= 1;
    }

    if (depth === 0 && quote === null) {
      const joined = buf.join(' ').replace(/\s+/g, ' ').trim();
      if (joined) out.push(joined);
      buf = [];
    }
  }

  if (buf.length) {
    const joined = buf.join(' ').replace(/\s+/g, ' ').trim();
    if (joined) out.push(joined);
  }
  return out;
}

export function splitSpwPathFragment(rawPath: string): { path: string; fragment?: string } {
  const idx = rawPath.indexOf('#');
  if (idx < 0) return { path: rawPath.trim() };
  const path = rawPath.slice(0, idx).trim();
  const fragment = rawPath.slice(idx + 1).trim();
  return fragment ? { path, fragment } : { path };
}

export function normalizeSpwPath(rawPath: string): string {
  const clean = rawPath.trim();
  if (!clean) return DEFAULT_DIR;
  if (/^https?:\/\//i.test(clean)) return clean;

  const isDirHint = clean.endsWith('/') && clean !== '/';
  const parts = clean.split('/');
  const stack: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      if (stack.length > 0) stack.pop();
    } else {
      stack.push(part);
    }
  }
  if (stack.length === 0) return '/';
  const normalized = `/${stack.join('/')}`;
  return isDirHint && !normalized.endsWith('.spw') ? normalized : normalized;
}

export function dirOfSpwPath(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    try {
      const u = new URL(path);
      const parts = u.pathname.split('/').filter(Boolean);
      parts.pop();
      return `${u.origin}/${parts.join('/')}`.replace(/\/$/, '') || u.origin;
    } catch {
      return DEFAULT_DIR;
    }
  }
  const normalized = normalizeSpwPath(path);
  if (normalized === '/') return '/';
  if (!normalized.includes('.', normalized.lastIndexOf('/')) && !normalized.endsWith('.spw')) {
    return normalized;
  }
  const cut = normalized.lastIndexOf('/');
  return cut <= 0 ? '/' : normalized.slice(0, cut);
}

export function parentDirOf(dirOrFile: string): string {
  const normalized = normalizeSpwPath(dirOrFile);
  const idx = normalized.lastIndexOf('/');
  return idx <= 0 ? '/' : normalized.slice(0, idx);
}

export function resolveSpwPath(basePath: string, rawRef: string): { path: string; fragment?: string } {
  const { path, fragment } = splitSpwPathFragment(rawRef);
  if (!path) return { path: normalizeSpwPath(basePath), fragment };
  if (/^https?:\/\//i.test(path)) return { path, fragment };
  if (path.startsWith('/')) return { path: normalizeSpwPath(path), fragment };

  const baseDir = dirOfSpwPath(basePath);
  if (/^https?:\/\//i.test(baseDir)) {
    try {
      const resolved = new URL(path, `${baseDir.replace(/\/$/, '')}/`).toString();
      return { path: resolved, fragment };
    } catch {
      return { path, fragment };
    }
  }
  const combined = `${baseDir === '/' ? '' : baseDir}/${path}`;
  return { path: normalizeSpwPath(combined), fragment };
}

/** Extract `~"..."` / `@alias: ~"..."` references from raw `.spw` text. */
export function extractSpwReferences(text: string, basePath = `${DEFAULT_DIR}/pasted.spw`): SpwReference[] {
  const refs: SpwReference[] = [];
  const seen = new Set<string>();
  const refPattern = /(?:@([A-Za-z0-9_.-]+)\s*:\s*)?~\s*"([^"\n]+)"/g;

  for (const rawLine of stripSpwComments(text).split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('//')) continue;
    let match: RegExpExecArray | null;
    refPattern.lastIndex = 0;
    while ((match = refPattern.exec(line)) !== null) {
      const alias = match[1]?.trim() || undefined;
      const rawPath = match[2].trim();
      const { path, fragment } = resolveSpwPath(basePath, rawPath);
      const dedupe = `${path}#${fragment ?? ''}`;
      if (seen.has(dedupe)) continue;
      seen.add(dedupe);
      refs.push({ alias, rawPath, resolvedPath: path, fragment, line });
    }
  }
  return refs;
}

/** Classify raw clipboard / typed text before routing it to Spw or prose. */
export function classifySpwInput(raw: string, basePath = `${DEFAULT_DIR}/pasted.spw`): SpwInspection {
  const text = raw.trim();
  const empty: SpwInspection = { kind: 'prose-or-prompt', expressions: [], frames: [], tags: [], references: [] };
  if (!text) return empty;

  if ((text.startsWith('{') && text.endsWith('}')) || (text.startsWith('[') && text.endsWith(']'))) {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object' && ('nodes' in parsed || Array.isArray(parsed))) {
        return { ...empty, kind: 'canvas-json' };
      }
    } catch {
      // Fall through: could be Spw `{ ... }` or `[...]` block!
    }
  }

  if (/^https?:\/\/\S+$/i.test(text) && (text.includes('spw=') || text.includes('.spw') || text.includes('spw.quest'))) {
    return {
      kind: 'spw-url',
      expressions: [],
      frames: [],
      tags: [],
      references: [{ rawPath: text, resolvedPath: text, line: text }],
    };
  }

  const expressions = parseSpwExpressions(text);
  const frames: string[] = [];
  const tags: string[] = [];
  for (const expr of expressions) {
    if (expr.startsWith('#>')) frames.push(expr.slice(2).trim());
    else if (expr.startsWith('#:')) tags.push(expr.slice(2).trim());
  }
  const references = extractSpwReferences(text, basePath);

  const hasSpwSigils = /(^|[\s{([])([#@~^?!*=.&%$]|->|<~|~>)/.test(text)
    || /[\[{()][^\n]*[\]})]/.test(text);

  if (expressions.length > 1 || frames.length > 0 || references.length > 0 || tags.length > 0) {
    return { kind: 'spw-script', expressions, frames, tags, references };
  }
  if (expressions.length === 1 && hasSpwSigils) {
    return { kind: 'spw-snippet', expressions, frames, tags, references };
  }
  return { kind: 'prose-or-prompt', expressions, frames, tags, references };
}

// --- Seeded Spw Tree Memory ---

const SEED_DOCS: Record<string, string> = {
  '/.spw/index.spw': `# spwashi.com registry
#>spw_index
#:workspace #manifest
@surfaces: ~"./surfaces.spw"
@domains: ~"./domains.spw"
@conventions: ~"./conventions/index.spw"
@caches: ~"./caches/index.spw"
@factshift_surface: ~"./surfaces/factshift-center.spw"
`,
  '/.spw/surfaces.spw': `# surface declarations
#>spw_surfaces
@factshift: ~"./surfaces/factshift-center.spw"
`,
  '/.spw/domains.spw': `# domains on this workbench
#>spw_domains
domain[spwashi]{ role[studio], host["spwashi.com"] }
domain[factshift]{ role[spatial-spw], host["factshift.center"] }
domain[spw_quest]{ role[quests-and-scripts], host["spw.quest"] }
`,
  '/.spw/conventions/index.spw': `# conventions
#>spw_conventions
@css: ~"./css-instruction.spw"
@copy: ~"./copy-accessor.spw"
@wonder: ~"./wonder-architecture.spw"
`,
  '/.spw/caches/index.spw': `# active concept caches
#>spw_caches
@paste_grounding: ~"./factshift-paste-grounding-2026-11.spw"
@theory_of_mind: ~"./factshift-theory-of-mind-2026-11.spw"
@substrate_frames: ~"./factshift-substrate-frames-2026-11.spw"
`,
  '/.spw/surfaces/factshift-center.spw': `# factshift.center surface
#>factshift_center
#:canvas #substrate
mode[spw]{ lens[line, anatomy, file-map] }
plane[stage]{ scale, enter[#>frame], fold[~brace], up[^parent] }
`,
  '/.spw/caches/factshift-paste-grounding-2026-11.spw': `# paste grounding
#>paste_grounding
@handle: ~"../surfaces/factshift-center.spw"
route[spw_quest]{ paste -> classify -> project_tree }
`,
  '/.spw/caches/factshift-theory-of-mind-2026-11.spw': `# theory of mind
#>theory_of_mind
principle[scrub]{ edges[left: recent, right: context] }
principle[scale]{ cognitive_plane[@node, @sel, {body}, @stage] }
`,
  '/.spw/caches/factshift-substrate-frames-2026-11.spw': `# substrate frames
#>substrate_frames
tier[tree]{ root["/.spw"], crawl[ref], cache[local_memory] }
`,
};

let nodes = new Map<string, SpwTreeNode>();
let currentPath = '/.spw/index.spw';
const listeners = new Set<() => void>();

const nameOfPath = (path: string): string => {
  if (path === '/') return '/';
  const trimmed = path.replace(/\/$/, '');
  const idx = trimmed.lastIndexOf('/');
  return idx >= 0 ? trimmed.slice(idx + 1) : trimmed;
};

function ensureDirNodes(dirPath: string, origin: SpwTreeNode['origin']): void {
  if (/^https?:\/\//i.test(dirPath)) return;
  let cursor = normalizeSpwPath(dirPath);
  while (cursor && cursor !== '/') {
    if (!nodes.has(cursor)) {
      nodes.set(cursor, {
        path: cursor,
        name: nameOfPath(cursor),
        dir: parentDirOf(cursor),
        kind: 'dir',
        origin,
        source: '',
        frames: [],
        refs: [],
        updatedAt: Date.now(),
      });
    }
    cursor = parentDirOf(cursor);
  }
}

function ingestInternal(path: string, text: string, origin: SpwTreeNode['origin']): { node: SpwTreeNode; addedRefs: number } {
  const norm = normalizeSpwPath(path);
  const inspected = classifySpwInput(text, norm);
  const dir = dirOfSpwPath(norm);
  ensureDirNodes(dir, origin);

  const refs = inspected.references.map(r => r.resolvedPath);
  const node: SpwTreeNode = {
    path: norm,
    name: nameOfPath(norm),
    dir,
    kind: 'file',
    origin,
    source: text,
    frames: inspected.frames,
    refs,
    updatedAt: Date.now(),
  };
  nodes.set(norm, node);

  let addedRefs = 0;
  for (const ref of inspected.references) {
    if (!nodes.has(ref.resolvedPath)) {
      const refDir = dirOfSpwPath(ref.resolvedPath);
      ensureDirNodes(refDir, 'linked');
      nodes.set(ref.resolvedPath, {
        path: ref.resolvedPath,
        name: nameOfPath(ref.resolvedPath),
        dir: refDir,
        kind: 'file',
        origin: 'linked',
        source: '',
        frames: [],
        refs: [],
        updatedAt: Date.now(),
      });
      addedRefs += 1;
    }
  }
  return { node, addedRefs };
}

function seedTree(): void {
  nodes = new Map();
  for (const [path, source] of Object.entries(SEED_DOCS)) {
    ingestInternal(path, source, 'seed');
  }
}

function loadStorage(): void {
  seedTree();
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { currentPath?: string; nodes?: SpwTreeNode[] };
    if (Array.isArray(parsed.nodes)) {
      for (const item of parsed.nodes) {
        if (item && typeof item.path === 'string' && typeof item.kind === 'string') {
          nodes.set(item.path, item);
        }
      }
    }
    if (typeof parsed.currentPath === 'string' && nodes.has(parsed.currentPath)) {
      currentPath = parsed.currentPath;
    }
  } catch {
    // Ignore corrupt local tree state; seed stays intact.
  }
}

function saveStorage(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const nonSeed = Array.from(nodes.values())
      .filter(n => n.origin !== 'seed')
      .slice(-MAX_NODES);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ currentPath, nodes: nonSeed }));
  } catch {
    // Private browsing or quota full: keep in-memory tree for this session.
  }
}

function notify(): void {
  saveStorage();
  listeners.forEach(listener => listener());
}

loadStorage();

export function onSpwTree(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getCurrentSpwPath = (): string => currentPath;
export const getCurrentSpwDir = (): string => dirOfSpwPath(currentPath);
export const getSpwNode = (path: string): SpwTreeNode | undefined => nodes.get(normalizeSpwPath(path));
export const listAllSpwNodes = (): SpwTreeNode[] => Array.from(nodes.values());

export function setCurrentSpwPath(path: string): SpwTreeNode | undefined {
  const norm = normalizeSpwPath(path);
  if (!nodes.has(norm)) return undefined;
  currentPath = norm;
  notify();
  return nodes.get(norm);
}

/** Directories and files immediately visible in `dir` (sorted: dirs first, then files). */
export function listSpwChildren(dir = getCurrentSpwDir()): SpwTreeNode[] {
  const normDir = normalizeSpwPath(dir);
  return Array.from(nodes.values())
    .filter(node => {
      if (node.path === normDir) return false;
      if (node.kind === 'dir') return parentDirOf(node.path) === normDir;
      return node.dir === normDir;
    })
    .sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'dir' ? -1 : 1));
}

/** Ingest a pasted/loaded Spw document into local memory at `path` (auto-creates linked ref stubs). */
export function ingestSpwDocument(
  path: string,
  text: string,
  origin: SpwTreeNode['origin'] = 'pasted',
): { node: SpwTreeNode; addedRefs: number } {
  const result = ingestInternal(path, text, origin);
  currentPath = result.node.path;
  notify();
  return result;
}

/** Pick an informative workspace path for pasted `spw.quest` / `.spw` scripts based on `#>` frames or timestamp. */
export function suggestPastedSpwPath(text: string): string {
  const inspected = classifySpwInput(text);
  const rawSlug = inspected.frames[0] || inspected.tags[0] || 'pasted';
  const slug = rawSlug
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28) || 'snippet';
  return `/.spw/pasted/${slug}.spw`;
}

export function resetSpwTree(): void {
  seedTree();
  currentPath = '/.spw/index.spw';
  if (typeof localStorage !== 'undefined') {
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* noop */ }
  }
  listeners.forEach(listener => listener());
}

export type SpwFetchLike = (url: string) => Promise<{ ok: boolean; text: () => Promise<string> }>;

/**
 * Expand a path or relative `~"..."` reference into local memory.
 * - If source already lives in local memory, activates and returns it.
 * - If a fetcher (or global `fetch`) can retrieve `.spw` text from the site or URL,
 *   ingests it (`origin: 'crawled'`) so its own `~"..."` links enter the tree too.
 * - Otherwise preserves a reachable tree stub cleanly without failing the workflow.
 */
export async function crawlSpwPath(
  targetRef: string,
  fetcher?: SpwFetchLike,
): Promise<SpwCrawlResult> {
  const { path } = resolveSpwPath(currentPath, targetRef);
  const existing = nodes.get(path);
  if (existing && existing.kind === 'file' && existing.source.trim().length > 0) {
    currentPath = existing.path;
    notify();
    return {
      ok: true,
      status: 'cached',
      path: existing.path,
      node: existing,
      addedRefs: 0,
      message: `opened ${existing.name} (local memory)`,
    };
  }

  const doFetch: SpwFetchLike | null = fetcher
    ?? (typeof fetch === 'function' ? (url: string) => fetch(url, { mode: 'cors' }) : null);

  if (doFetch) {
    const candidates = /^https?:\/\//i.test(path)
      ? [path]
      : [path, `https://spwashi.com${path}`];
    for (const candidate of candidates) {
      try {
        const res = await doFetch(candidate);
        if (!res.ok) continue;
        const text = await res.text();
        if (!text.trim()) continue;
        const { node, addedRefs } = ingestInternal(path, text, 'crawled');
        currentPath = node.path;
        notify();
        return {
          ok: true,
          status: 'crawled',
          path: node.path,
          node,
          addedRefs,
          message: `crawled ${node.name} (+${addedRefs} linked)`,
        };
      } catch {
        // Offline or cross-origin blocked; try next candidate or keep local stub.
      }
    }
  }

  const fallback = existing ?? ingestInternal(path, `# stub: ${path}\n`, 'linked').node;
  currentPath = fallback.path;
  notify();
  return {
    ok: false,
    status: 'stub',
    path: fallback.path,
    node: fallback,
    addedRefs: 0,
    message: `${fallback.name} linked (paste source or inspect refs)`,
  };
}
