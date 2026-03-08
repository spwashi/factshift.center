import {processNode}  from "../../simulation/nodes/data/process";
import {NODE_MANAGER} from "../../simulation/nodes/nodes";


import {extendMenu}            from "../spw/commands/extended-menu";
import {forEachNode, pushNode} from "../../simulation/nodes/data/operate";

import {clearActiveNodes} from "../../init/hotkeys/handlers/clear-active-nodes";
import {loadParameters}   from "../../init/parameters/read";
import { acknowledgeSpwashiLonging } from "../../spwashi/callbacks";
import { setSpwashiKeystrokeRevealOrder } from "../../spwashi/ui";
import { getSpwashiParameters } from "../../spwashi/parameters";
import { reinitSpwashi } from "../../spwashi/simulation-state";
import type { FactshiftSimulationNode } from "../../../ts/types/global";

type StoryParamValue = string | number | boolean | null | undefined;
type StoryParams = Record<string, StoryParamValue>;
type StoryEffect = () => void;
type StoryEventPayload = {
  effect?: StoryEffect
  params?: StoryParams
  nodes?: FactshiftSimulationNode[]
};
type StoryEvent = {
  delay: number
  payload: StoryEventPayload
};
type StoryDefinition = {
  params?: StoryParams
  events?: StoryEvent[]
  runStory?: () => void
};
type StoryRegistry = Record<string, StoryDefinition>;

const fixX = (node: FactshiftSimulationNode, i: number): number => {
  node.fy = 75 * (i + 1);
  return node.fy;
};

const fixY = (node: FactshiftSimulationNode): number => {
  node.fx = 75;
  return node.fx;
};

function toSearchParams(params: StoryParams = {}): URLSearchParams {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      searchParams.set(key, String(value));
    }
  });

  return searchParams;
}


async function* loopOverTimeEntries(events: StoryEvent[]) {
  for (const {delay, payload} of events) {
    await new Promise(r => setTimeout(r, delay));
    yield payload;
  }
}

async function executeEvents(events: StoryEvent[]): Promise<void> {
  for await (const payload of loopOverTimeEntries(events)) {
    if (payload.effect) {
      payload.effect();
    }
    if (payload.params) {
      loadParameters(toSearchParams(payload.params));
    }
    if (payload.nodes) {
      const nodes = payload.nodes.map((node, index) =>
        NODE_MANAGER.normalize(
          processNode(node, index) as FactshiftSimulationNode,
          index,
        ),
      );
      pushNode(...nodes);
    }
    reinitSpwashi();
  }
}

function setParseField(value: string): void {
  const parseField = document.querySelector<HTMLInputElement>('#spw-parse-field');
  if (!parseField) {
    acknowledgeSpwashiLonging('wondering about parse field');
    return;
  }
  parseField.value = value;
  parseField.focus();
  const index = parseField.value.indexOf('&');
  if (index >= 0) {
    parseField.setSelectionRange(index, index + 1);
  }
}

function deleteAllStories(): void {
  Object.keys(stories).forEach(key => {
    delete stories[key];
  });
}

function getPhrases(): string[] {
  return ['< & >', '( & )', '{ & }', '[ & ]',];
}

function getNames(): string[] {
  return ['context', 'topic', 'structure', 'status'];
}

const phrases = getPhrases();
const names   = getNames();
const stories: StoryRegistry = {};

export function initializeStorySequence(reset = false): void {
  deleteAllStories();
  const index = names.shift();

  if (!index || reset) {
    phrases.length = 0;
    names.length   = 0;
    phrases.push(...getPhrases());
    names.push(...getNames());
    initializeStorySequence();
    return;
  }

  stories[index] = {
    params: {
      superpower: 'hyperlink',
    },
    events: [
      {delay: 300, payload: {params: {mode: 'spw'},}},
      {delay: 300, payload: {effect: () => setParseField(phrases.shift() ?? ''),}},
      {delay: 300, payload: {effect: initializeStorySequence}}]
  };
  initializeStoryMode();
}

initializeStorySequence();
stories.demo    = {
  params:   {
    width:         300,
    height:        500,
    superpower:    'hyperlink',
    velocityDecay: 0.9,
    center:        '150,250',
  },
  runStory: () => {
    const delay1 = 50;
    const delay2 = 300;
    const events: StoryEvent[] =
            [
              {delay: delay1, payload: {nodes: [{r: 10, x: 30, y: 50, text: {fx: 75, fontSize: 30}, name: 'hello'} as FactshiftSimulationNode]},},
              {delay: delay1, payload: {nodes: [{r: 10, x: 30, y: 100, text: {fx: 75, fontSize: 30}, name: 'how'} as FactshiftSimulationNode]},},
              {delay: delay1, payload: {nodes: [{r: 10, x: 30, y: 150, text: {fx: 75, fontSize: 30}, name: 'are'} as FactshiftSimulationNode]},},
              {delay: delay1, payload: {nodes: [{r: 10, x: 30, y: 200, text: {fx: 75, fontSize: 30}, name: 'you'} as FactshiftSimulationNode]},},
              {delay: delay1, payload: {nodes: [{r: 10, x: 30, y: 250, text: {fx: 75, fontSize: 30}, name: 'doing'} as FactshiftSimulationNode]},},
              {delay: delay1, payload: {nodes: [{r: 10, x: 30, y: 300, text: {fx: 75, fontSize: 30}, name: 'today'} as FactshiftSimulationNode]},},
              {delay: delay2, payload: {params: {charge: 500}},},
              {delay: delay1, payload: {params: {charge: 0}},},
              {delay: delay1, payload: {effect: () => forEachNode((node: FactshiftSimulationNode, i: number) => (fixY(node), fixX(node, i)))},},
              {delay: 300, payload: {effect: () => clearActiveNodes()},},
              {delay: 100, payload: {params: {mode: 'spw'}}},
              {delay: 300, payload: {effect: () => setParseField('i am doing & today')}},
            ]
    void executeEvents(events);
  }
};
stories.options = {
  events: [
    {delay: 300, payload: {params: {mode: 'spw'}}},
    {delay: 100, payload: {effect: () => setParseField(extendMenu)}},
    {
      delay: 1000, payload: {
        effect: () => {
          setSpwashiKeystrokeRevealOrder(1);
        }
      }
    },
  ]
};
stories.boon    = {
  events: [
    {delay: 300, payload: {params: {mode: 'spw'}}},
    {delay: 300, payload: {effect: () => setParseField('boon')}},
  ]
};

function runStory(story: StoryDefinition): void {
  loadParameters(toSearchParams(story.params));
  story.runStory?.();
  if (story.events) {
    void executeEvents(story.events);
  }
}

export function initializeStoryMode(): void {
  const parameters = getSpwashiParameters();
  const storyModeContainer = document.querySelector<HTMLElement>('#story-mode-container');
  if (!storyModeContainer) {
    acknowledgeSpwashiLonging('wondering about story mode container');
    return;
  }
  storyModeContainer.innerHTML = '';
  const buttonContainer        = document.createElement('div');
  buttonContainer.classList.add('button-container');
  storyModeContainer.appendChild(buttonContainer);
  Object.entries(stories).forEach(([title, story]) => {
    const button     = document.createElement('button');
    button.innerText = title;
    button.onclick   = () => {
      runStory(story);
    };
    buttonContainer.appendChild(button);
  });

  if (parameters.initialStory && stories[parameters.initialStory]) {
    runStory(stories[parameters.initialStory]);
  }
}
