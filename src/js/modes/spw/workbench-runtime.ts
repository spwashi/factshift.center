import { precipitateToSpw } from 'spw-workbench/runtime'

import { ensureSpwashiInterface } from "../../spwashi/interface";
import {
  getNodeCollection,
  replaceNodeCollection,
} from "../../simulation/nodes/nodes";
import { replaceLinkCollection } from "../../simulation/edges/management";
import { NODE_MANAGER } from "../../simulation/nodes/nodes";

import type {
  FactshiftSimulationLink,
  FactshiftSimulationNode,
  FactshiftWorkbenchRun,
} from "../../../ts/types/global";

const WORKBENCH_RUNTIME_KIND = "__workbench-runtime";
const MAX_REGISTER_NODES = 18;
const MAX_ISSUE_NODES = 8;

function isWorkbenchRuntimeNode(node: FactshiftSimulationNode): boolean {
  return node.kind?.split(" + ").includes(WORKBENCH_RUNTIME_KIND) ?? false;
}

function isWorkbenchRuntimeLink(link: FactshiftSimulationLink): boolean {
  return String(link.kind ?? "").split(" + ").includes(WORKBENCH_RUNTIME_KIND);
}

function runtimeKind(role: string): string {
  return `${WORKBENCH_RUNTIME_KIND} + ${role}`;
}

function outputElement(): HTMLOutputElement | null {
  return document.querySelector<HTMLOutputElement>("#output");
}

function writeWorkbenchOutput(text: string): void {
  const output = outputElement();
  if (!output) {
    return;
  }
  output.textContent = text;
}

function preventDefaultInteraction(event: unknown): void {
  if (event instanceof MouseEvent || event instanceof KeyboardEvent) {
    event.preventDefault();
  }
}

function summarizeRuntimeRun(run: FactshiftWorkbenchRun): string {
  const header = [
    `Spw runtime ${run.result.success ? "succeeded" : "failed"}`,
    `source length: ${run.source.length}`,
    `stages: ${run.precipitates.map(precipitate => precipitate.stage).join(" -> ") || "none"}`,
  ];

  if (!run.result.success) {
    const issues = run.result.issues.map(issue => `- ${issue.stage}: ${issue.message}`);
    return [...header, "", "issues", ...issues, "", run.projectionSpw].join("\n");
  }

  const registerCount = Object.keys(run.result.runtime.registers.entries).length;
  return [
    ...header,
    `registers: ${registerCount}`,
    `traces: ${run.result.runtime.traces.length}`,
    "",
    run.projectionSpw,
  ].join("\n");
}

function formatRegisterDetail(
  key: string,
  run: FactshiftWorkbenchRun,
): string {
  if (!run.result.success) {
    return summarizeRuntimeRun(run);
  }

  const entry = run.result.runtime.registers.entries[key];
  if (!entry) {
    return summarizeRuntimeRun(run);
  }

  return [
    `register ${key}`,
    "",
    JSON.stringify(entry, null, 2),
  ].join("\n");
}

function formatPrecipitateDetail(
  stageId: string,
  run: FactshiftWorkbenchRun,
): string {
  const precipitate = run.precipitates.find(item => item.stage === stageId);
  if (!precipitate) {
    return summarizeRuntimeRun(run);
  }

  return [
    `${precipitate.stage}`,
    precipitate.delta,
    "",
    precipitateToSpw(precipitate),
  ].join("\n");
}

function baseNode(
  run: FactshiftWorkbenchRun,
  node: FactshiftSimulationNode,
): FactshiftSimulationNode {
  const existingClick = node.callbacks?.click;
  return {
    ...node,
    callbacks: {
      ...node.callbacks,
      click(event: unknown, dataNode: FactshiftSimulationNode): void {
        preventDefaultInteraction(event);
        if (existingClick) {
          existingClick(event, dataNode);
          return;
        }
        writeWorkbenchOutput(summarizeRuntimeRun(run));
      },
    },
  };
}

function stageNodes(
  run: FactshiftWorkbenchRun,
  width: number,
): FactshiftSimulationNode[] {
  const startX = Math.max(120, width - 380);
  const y = 180;
  const gap = 110;

  return run.precipitates.map((precipitate, index) => {
    const detail = formatPrecipitateDetail(precipitate.stage, run);
    return baseNode(run, {
      id: `workbench-stage:${precipitate.stage}`,
      identity: precipitate.stage,
      name: precipitate.stage,
      description: precipitate.delta,
      kind: runtimeKind("stage"),
      x: startX + gap * index,
      y,
      fx: startX + gap * index,
      fy: y,
      r: 24,
      colorindex: (index % 13) + 1,
      text: { fontSize: 13 },
      callbacks: {
        click(event: unknown): void {
          preventDefaultInteraction(event);
          writeWorkbenchOutput(detail);
        },
      },
    });
  });
}

function registerNodes(
  run: FactshiftWorkbenchRun,
  width: number,
): FactshiftSimulationNode[] {
  if (!run.result.success) {
    return run.result.issues.slice(0, MAX_ISSUE_NODES).map((issue, index) => {
      const startX = Math.max(120, width - 380);
      const x = startX + (index % 2) * 160;
      const y = 300 + Math.floor(index / 2) * 90;
      return baseNode(run, {
        id: `workbench-issue:${index}`,
        identity: `${issue.stage}:${index}`,
        name: issue.stage,
        description: issue.message,
        kind: runtimeKind("issue"),
        x,
        y,
        fx: x,
        fy: y,
        r: 20,
        color: "var(--accent-color-main)",
        text: { fontSize: 12 },
        callbacks: {
          click(event: unknown): void {
            preventDefaultInteraction(event);
            writeWorkbenchOutput([
              `issue ${issue.stage}`,
              "",
              issue.message,
              "",
              run.projectionSpw,
            ].join("\n"));
          },
        },
      });
    });
  }

  const entries = Object.entries(run.result.runtime.registers.entries)
    .slice(0, MAX_REGISTER_NODES);
  const startX = Math.max(120, width - 380);

  return entries.map(([key, entry], index) => {
    const x = startX + (index % 2) * 160;
    const y = 300 + Math.floor(index / 2) * 90;
    const measureDepth = entry.meta.measureDepth ?? 0;
    const radius = Math.max(18, Math.min(34, 18 + measureDepth * 3));

    return baseNode(run, {
      id: `workbench-register:${key}`,
      identity: key,
      name: key,
      description: entry.meta.descriptor.name,
      kind: runtimeKind("register"),
      x,
      y,
      fx: x,
      fy: y,
      r: radius,
      colorindex: ((index + 4) % 13) + 1,
      text: { fontSize: 12 },
      callbacks: {
        click(event: unknown): void {
          preventDefaultInteraction(event);
          writeWorkbenchOutput(formatRegisterDetail(key, run));
        },
      },
    });
  });
}

function stageLinks(run: FactshiftWorkbenchRun): FactshiftSimulationLink[] {
  const stageIds = run.precipitates.map(precipitate => `workbench-stage:${precipitate.stage}`);
  const links: FactshiftSimulationLink[] = [];

  for (let index = 0; index < stageIds.length - 1; index += 1) {
    links.push({
      source: stageIds[index],
      target: stageIds[index + 1],
      strength: 0.05,
      colorindex: 1,
      kind: runtimeKind("link"),
    });
  }

  return links;
}

export function renderWorkbenchRuntime(
  run: FactshiftWorkbenchRun,
): void {
  writeWorkbenchOutput(summarizeRuntimeRun(run));
}

export function syncWorkbenchRuntimeProjection(
  run: FactshiftWorkbenchRun,
): void {
  const spwashi = ensureSpwashiInterface();
  const width = spwashi.parameters.width ?? window.innerWidth;

  const retainedNodes = getNodeCollection().filter(node => !isWorkbenchRuntimeNode(node));
  const projectedNodes = [
    ...stageNodes(run, width),
    ...registerNodes(run, width),
  ].map((node, index) => {
    const normalized = NODE_MANAGER.normalize(
      node,
      retainedNodes.length + index,
      {},
      true,
    );
    return NODE_MANAGER.processNode(normalized, retainedNodes.length + index);
  });

  replaceNodeCollection([...retainedNodes, ...projectedNodes]);

  const retainedLinks = spwashi.links.filter(link => !isWorkbenchRuntimeLink(link));
  replaceLinkCollection([...retainedLinks, ...stageLinks(run)]);
}
