import {initSimulationRoot} from "../simulation/simulation";
import {initCallbacks}      from "./callbacks/initCallbacks";
import {initListeners}      from "./listeners/initListeners";
import {pushHelpTopics}     from "../modes/spw/commands/help";
import {setDocumentMode}    from "../modes";
import {processSpwInput}    from "../modes/spw/process-spw-input";
import {ensureSpwashiInterface} from "../spwashi/interface";
import { getSpwashiEditor } from "../spwashi/editor-state";
import { getSpwashiItem } from "../spwashi/storage";

export function initRoot() {
  const spwashi = ensureSpwashiInterface();
  initSimulationRoot();
  initCallbacks();
  initListeners();

  switch (window.location.pathname) {
    case '/demo':
      setTimeout(() => {
        processSpwInput([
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
                        ].join('\n')
                         .trim())
      }, 100)
      break;
    case '/help':
      pushHelpTopics();
      getSpwashiEditor().value = getSpwashiItem('help', 'focal.root') || '';
      setDocumentMode('spw', false, true);
      break;
  }
}
