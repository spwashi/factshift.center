import type {
  FactshiftEditorStateSurface,
  FactshiftOperatorPriming,
  FactshiftSimulationNode,
} from "../../ts/types/global";
import { getSpwashiState } from "./state";

export function getSpwashiEditorState(): FactshiftEditorStateSurface {
  return getSpwashiState().editorState;
}

export function getSpwashiSelectedNodes(): FactshiftSimulationNode[] {
  return getSpwashiEditorState().selectedNodes;
}

export function getSpwashiPerspectiveMap(): Map<unknown, unknown> | undefined {
  return getSpwashiEditorState().perspectiveMap;
}

export function getSpwashiEditor(): FactshiftEditorStateSurface["element"] {
  return getSpwashiEditorState().element;
}

export function getSpwashiOperatorPriming():
  | FactshiftOperatorPriming
  | null
  | undefined {
  return getSpwashiEditorState().operatorPriming;
}

export function setSpwashiEditor(
  element: FactshiftEditorStateSurface["element"],
): FactshiftEditorStateSurface["element"] {
  getSpwashiEditorState().element = element;
  return element;
}

export function setSpwashiPerspectiveMap(
  perspectiveMap: Map<unknown, unknown>,
): Map<unknown, unknown> {
  getSpwashiEditorState().perspectiveMap = perspectiveMap;
  return perspectiveMap;
}

export function replaceSpwashiSelectedNodes(
  selectedNodes: FactshiftSimulationNode[],
): FactshiftSimulationNode[] {
  getSpwashiEditorState().selectedNodes = selectedNodes;
  return selectedNodes;
}

export function setSpwashiOperatorPriming(
  operatorPriming: FactshiftOperatorPriming | null,
): FactshiftOperatorPriming | null {
  getSpwashiEditorState().operatorPriming = operatorPriming;
  return operatorPriming;
}
