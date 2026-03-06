import {CharacterCursor} from "../../vendor/spw/core/node/cursor.mjs";
import {parse}           from "../../vendor/spw/parser/parse.mjs";
import {NODE_MANAGER}    from "../../simulation/nodes/nodes";
import {initFocalSquare}                    from "../../ui/focal-point";
import {setDocumentMode}                    from "../index";
import {initSpwParseField, processSpwInput} from "./process-spw-input";
import {initPageImage}                      from "../../ui/page-image";
import {mapNodes, pushNode}                 from "../../simulation/nodes/data/operate";
import {getDocumentDataIndex}               from "../dataindex/util";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import {
  getSpwashiPerspectiveMap,
  setSpwashiEditor,
  setSpwashiPerspectiveMap,
} from "../../spwashi/editor-state";
import { reinitSpwashi } from "../../spwashi/simulation-state";
import { setSpwashiItem } from "../../spwashi/storage";

const parseSpw = (text) => {
  const tokens    = [];
  const generator = parse(text, {asGenerator: true});
  for (let value of generator) {
    if (CharacterCursor.isCharacterCursor(value)) {
      tokens.push(value.getToken());
    }
  }

  const perspective = getDocumentDataIndex();
  const tokenObj    = {};
  tokens.forEach(token => tokenObj[token.identity] = tokenObj[token.identity] || token);
  const newIdentities = appendIdentities(perspective, Object.keys(tokenObj), tokenObj);
  return newIdentities.map(identity => tokenObj[identity]);
}

function appendIdentities(perspective, identities, tokenObj) {
  const spwashi = ensureSpwashiInterface();
  const perspectiveMap = getSpwashiPerspectiveMap();
  if (!perspectiveMap.has(perspective)) {
    perspectiveMap.set(perspective, {
      identities: new Set(),
      tokenObj:   {},
    });
  }
  const perspectiveDict = perspectiveMap.get(perspective);
  const newIdentities   = identities.filter(identity => !perspectiveDict.identities.has(identity));
  newIdentities.forEach(identity => {
    perspectiveDict.identities.add(identity);
  });
  Object.assign(perspectiveDict.tokenObj, tokenObj);
  return newIdentities;
}

function getTokenObj(identities) {
  return Object.fromEntries(identities.map(identity => [identity, {identity}]));
}

export function initializeSpwParseField() {
  const spwashi = ensureSpwashiInterface();
  initPageImage();
  setSpwashiPerspectiveMap(new Map());
  const perspective             = getDocumentDataIndex();
  const identities              = mapNodes(node => node.identity);
  appendIdentities(perspective, identities, getTokenObj(identities));

  const spwInput           = initSpwParseField();
  setSpwashiEditor(spwInput);
  if (!spwInput) {
    spwashi.callbacks.acknowledgeLonging('wondering about spw input')
    return;
  }
  const button = document.querySelector('#parse-spw');
  if (!button) {
    spwashi.callbacks.acknowledgeLonging('wondering about button');
  }
  button.onclick = () => {
    const {nextDocumentMode, liveStrings, valueStrings} = processSpwInput(spwInput.value);
    setDocumentMode(nextDocumentMode, false);
    spwInput.value    = valueStrings.join('\n');
    const textToParse = liveStrings.filter(l => typeof l === 'string').join('\n');
    setSpwashiItem('parameters.spw-parse-field', textToParse);
    const parsed   = parseSpw(textToParse);
    const newNodes = JSON.parse(JSON.stringify(parsed));
    newNodes.forEach(NODE_MANAGER.processNode);
    pushNode(...newNodes);
    reinitSpwashi();
    initFocalSquare().focus();
  }
}
