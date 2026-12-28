import { setHeldLine } from "../modes/spw/held-line";
import { SPW_LINE_LIMIT } from "../modes/spw/stage-address";
import { SPW_QUERY_READ_LIMIT } from "../modes/spw/stage-address";
import {initSimulationRoot} from "../simulation/simulation";
import {initCallbacks}      from "./callbacks/initCallbacks";
import {initListeners}      from "./listeners/initListeners";
import {pushHelpTopics}     from "../modes/spw/commands/help";
import {setDocumentMode}    from "../modes";
import {processSpwInput}    from "../modes/spw/process-spw-input";
import {getSpwashiEditor}   from "../spwashi/editor-state";
import {getSpwashiItem, setSpwashiItem} from "../spwashi/storage";
import {projectLineAnatomy} from "../modes/spw/line-anatomy";
import {showHeldExpressions} from "../ui/held-expressions";
import {reinitSpwashi}      from "../spwashi/simulation-state";
import {arrivingLine}     from "../../ts/domains/novelty";
import {applyDomainNoveltyForTitle} from "../ui/domain-enhancements";

const DEMO_SPW_INPUT = [
  'bonk',
  'add=3',
  'bonk',
  'add=50',
  'bonk',
  'add=10',
  'bonk',
  'unfix',
  'r=10',
  'group',
  'bane',
  'no center',
  // 'charge=-100',
  'vd=.9',
  // 'this is a thought',
  'minimalism',
].join('\n').trim();

/**
 * ?spw=<line> holds one line of Spw on the canvas as the concept it names: the
 * word at the center, its mode as a frame, its parts held, its concept pulling
 * outward. The line also waits in the Spw editor, so Spw mode can rework it or
 * run it through the workbench runtime. Query-string physics, for words.
 */
function holdSpwLineFromAddress(): void {
  // A #spw64= script carried by the fragment is read whole by initSpwTalk();
  // never let a stale ?spw= or delayed projection clobber it on arrival.
  if (window.location.hash.startsWith('#spw64=')) return;
  const params = new URLSearchParams(window.location.search);
  const title = params.get('title')?.trim() ?? '';
  // A title that names an ecosystem site takes the site's color and feel, as
  // the same title typed would (domain-enhancements.ts).
  if (title) applyDomainNoveltyForTitle(title);
  const rawSpw = params.get('spw') ?? '';
  const line = arrivingLine(rawSpw.slice(0, Math.max(SPW_LINE_LIMIT, SPW_QUERY_READ_LIMIT)), title);
  if (!line) return;
  // The held expression is the page's concept, unless ?title= names another.
  setHeldLine(line, { project: false, address: false, title: !title });
  setTimeout(() => {
    projectLineAnatomy(line);
    reinitSpwashi();
  }, 100);
}

export function initRoot(): void {
  initSimulationRoot();
  initCallbacks();
  initListeners();
  holdSpwLineFromAddress();

  switch (window.location.pathname) {
    case '/demo':
      setTimeout(() => {
        processSpwInput(DEMO_SPW_INPUT);
      }, 100);
      break;
    case '/help':
      pushHelpTopics();
      const spwEditor = getSpwashiEditor();
      if (spwEditor) {
        const helpText = getSpwashiItem('help', 'focal.root');
        spwEditor.value = typeof helpText === 'string' ? helpText : '';
      }
      setDocumentMode('spw', false, true);
      break;
  }
}
