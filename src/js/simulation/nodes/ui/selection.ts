import type { BaseType, EnterElement, Selection } from "d3";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

/** A node's `g.node-group`, or one of the groups inside it, bound to the node it draws. */
export type NodeGroupSelection = Selection<SVGGElement, FactshiftSimulationNode, BaseType, unknown>;

/** The nodes a data join has no `g.node-group` for yet, as the join hands them to `enter`. */
export type NodeEnterSelection = Selection<EnterElement, FactshiftSimulationNode, BaseType, unknown>;
