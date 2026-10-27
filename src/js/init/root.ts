import {initSimulationRoot} from "../simulation/simulation";
import {initCallbacks}      from "./callbacks/initCallbacks";
import {initListeners}      from "./listeners/initListeners";
import {pushHelpTopics}     from "../modes/spw/commands/help";
import {setDocumentMode}    from "../modes";
import {processSpwInput}    from "../modes/spw/process-spw-input";
import {getSpwashiEditor}   from "../spwashi/editor-state";
import {getSpwashiItem}     from "../spwashi/storage";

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
 * ?spw=<line> holds one line of Spw on the canvas. Spw mode opens with the line
 * in its editor and runs it through the workbench runtime, as pressing parse
 * would, so the concept lands on the canvas and stays in reach to rework.
 * Query-string physics, for words.
 */
function holdSpwLineFromAddress(): void {
  const line = new URLSearchParams(window.location.search).get('spw')?.trim().slice(0, SPW_LINE_LIMIT);
  if (!line) return;
  setTimeout(() => {
    setDocumentMode('spw', false, true);
    setTimeout(() => {
      const spwEditor = getSpwashiEditor();
      if (!spwEditor) return;
      spwEditor.value = line;
      document.querySelector<HTMLButtonElement>('#parse-spw')?.click();
    }, 100);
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
