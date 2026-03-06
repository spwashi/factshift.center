import { getSpwashiState } from "./state";

export function getSpwashiEditorState() {
  return getSpwashiState().editorState;
}

export function getSpwashiSelectedNodes() {
  return getSpwashiEditorState().selectedNodes;
}

export function getSpwashiPerspectiveMap() {
  return getSpwashiEditorState().perspectiveMap;
}

export function getSpwashiEditor() {
  return getSpwashiEditorState().element;
}

export function setSpwashiEditor(element) {
  getSpwashiEditorState().element = element;
  return element;
}

export function setSpwashiPerspectiveMap(perspectiveMap) {
  getSpwashiEditorState().perspectiveMap = perspectiveMap;
  return perspectiveMap;
}

export function replaceSpwashiSelectedNodes(selectedNodes) {
  getSpwashiEditorState().selectedNodes = selectedNodes;
  return selectedNodes;
}
