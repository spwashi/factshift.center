import { forceSimulation } from "d3";

import type {
  FactshiftAppState,
  FactshiftSimulationLink,
  FactshiftSimulationNode,
  FactshiftSimulationStateSurface,
} from "../../ts/types/global";

import { getNodeImageHref } from "./nodes/attr/href";
import { clearLinkCollection } from "./edges/management/index";
import { initSvgEvents } from "./events";
import { NODE_MANAGER } from "./nodes/nodes";
import { clearNodeCollection } from "./nodes/management/index";
import {
  assignSpwashiBindings,
  assignSpwashiState,
  ensureSpwashiInterface,
} from "../spwashi/interface";
import { setSpwashiItem } from "../spwashi/storage";
import { initSvgProperties, simulationElements } from "./basic";
import { getDefaultRects } from "./rects/data/default";

function initNodes(): void {
  assignSpwashiBindings({
    clearCachedNodes: () => {
      setSpwashiItem("nodes", []);
      setSpwashiItem("parameters.nodes-input", []);
      setSpwashiItem("parameters.nodes-input-map-fn-string", "");
      try {
        window.localStorage.removeItem("factshift.regions");
        window.localStorage.removeItem("factshift.pins");
      } catch {
        // Private window may refuse direct storage access.
      }
    },
    getNodeImageHref,
    getNode: ((id: unknown, perspective?: unknown) =>
      NODE_MANAGER.getNode(id, perspective as never)) as NonNullable<
      FactshiftSimulationStateSurface["getNode"]
    >,
  });
  clearNodeCollection();
}

function initEdges(): void {
  clearLinkCollection();
}

function initRects(): void {
  assignSpwashiState({ rects: getDefaultRects() as FactshiftAppState["rects"] });
}

export function initSimulationRoot(): void {
  ensureSpwashiInterface();

  // default handler for refreshing the simulation
  assignSpwashiBindings({
    reinit: () => console.log("reinit not yet defined"),
  });

  // try to prevent FOUC
  initSvgProperties(simulationElements.svg);

  // initialize base simulation data
  initNodes();
  initEdges();

  // d3 force simulation
  assignSpwashiState({
    simulation: forceSimulation<FactshiftSimulationNode, FactshiftSimulationLink>(),
  });

  // Rect telemetry reads from the live simulation instance during setup.
  initRects();

  // initialize simulation update
  import("./reinit")
    .then(({reinit}) => {
      assignSpwashiBindings({ reinit });
      reinit();
    });
}
