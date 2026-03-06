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
