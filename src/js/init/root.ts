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

/** The longest line ?spw= carries onto the canvas; one concept, not a file. */
const SPW_LINE_LIMIT = 400;

/**
 * ?spw=<line> holds one line of Spw on the canvas as the concept it names: the
 * word at the center, its mode as a frame, its parts held, its concept pulling
 * outward. The line also waits in the Spw editor, so Spw mode can rework it or
 * run it through the workbench runtime. Query-string physics, for words.
 */
function holdSpwLineFromAddress(): void {
  const params = new URLSearchParams(window.location.search);
  const line = params.get('spw')?.trim().slice(0, SPW_LINE_LIMIT);
  if (!line) return;
  setSpwashiItem('parameters.spw-parse-field', line);
  // The held expression is the page's concept, unless ?title= names another.
  if (!params.has('title')) {
    document.title = line;
    const heading = document.querySelector('h1');
    if (heading) {
      heading.innerText = line;
      heading.dataset.expression = '';
    }
  }
  showHeldExpressions([line]);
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
