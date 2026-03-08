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

export function initRoot(): void {
  initSimulationRoot();
  initCallbacks();
  initListeners();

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
