import {processNode}  from "../../simulation/nodes/data/process";
import {NODE_MANAGER} from "../../simulation/nodes/nodes";


import {extendMenu}            from "../spw/commands/extended-menu";
import {forEachNode, pushNode} from "../../simulation/nodes/data/operate";

import {clearActiveNodes} from "../../init/hotkeys/handlers/clear-active-nodes";
import {loadParameters}   from "../../init/parameters/read";
import { acknowledgeSpwashiLonging } from "../../spwashi/callbacks";
import { setSpwashiKeystrokeRevealOrder } from "../../spwashi/ui";
import { getSpwashiParameters } from "../../spwashi/parameters";
import { setDocumentMode } from "../index";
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
  instruction: string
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
  const parseField = document.querySelector<HTMLTextAreaElement>('#spw-parse-field');
  if (!parseField) {
    acknowledgeSpwashiLonging('wondering about parse field');
    return;
  }
  parseField.value = value;
  parseField.dispatchEvent(new Event('input', { bubbles: true }));
  parseField.focus();
  const index = parseField.value.indexOf('&');
  if (index >= 0) {
    parseField.setSelectionRange(index, index + 1);
  }
}

function deleteAllStories(): void {
  getNames().forEach(key => { delete stories[key]; });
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
    instruction: {
      context: 'Watch the same line change as its braces change. Then edit the line and compare what each brace groups.',
      topic: 'Follow a topic marker into the Spw editor. Try changing the marked words, then run the line again.',
      structure: 'See how brackets expose structure. Add or move a bracket in the prompt and run it to compare the map.',
      status: 'Watch a status marker become part of the line. Change its value and see which nodes respond.',
    }[index] ?? 'Watch the prompt and canvas change together. Then edit the resulting line and run it yourself.',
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
// Quest's examples change one relation at a time. Each opens as a line the
// reader can run, frame, and edit with the same tools as any other line.
const expressionStories = [
  { name: 'door', line: 'door[closed]{hinge, frame, key}', instruction: 'Run · tap a brace · enter its parts.' },
  { name: 'nested shelf', line: 'shelf{chip{ring, pill}, card{lifted}}', instruction: 'Run · frame chip · step out to shelf.' },
  { name: 'question', line: '?["why the same door"]{ !probe{ "count the doors this week" } }', instruction: 'Run · follow the question into its probe.' },
  { name: 'local laws', line: '~soup{beans, salt}', instruction: 'Run · change ~ to = · compare the motion.' },
  { name: 'gathering', line: '*gathering(monthly)[open]{host, access, food}<neighbors>', instruction: 'Run · select a part · add what is missing.' },
];
for (const { name, line, instruction } of expressionStories) {
  stories[name] = {
    instruction: `${line} · ${instruction}`,
    events: [
      { delay: 0, payload: { params: { mode: 'spw' } } },
      { delay: 0, payload: { effect: () => setParseField(line) } },
    ],
  };
}
stories.demo    = {
  instruction: 'Watch a sentence arrive one word at a time, then gather into a line. Try changing “hello & today” and run it.',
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
  instruction: 'Open the Spw command menu and reveal its keyboard path. Choose a command, then try it from the prompt.',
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
  instruction: 'Run a single valence word. Select its node and explore how the map and color tools describe it.',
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
  const focus = document.createElement('p');
  focus.className = 'story-focus';
  focus.dataset.role = 'story-focus';
  focus.textContent = '^story';
  storyModeContainer.appendChild(focus);
  const buttonContainer        = document.createElement('div');
  buttonContainer.classList.add('action-group');
  const introduction = document.createElement('p');
  introduction.textContent = 'A story runs a scene. It does not arrange the selection or tune the field. Inspect the run in debug.';
  storyModeContainer.appendChild(introduction);
  storyModeContainer.appendChild(buttonContainer);
  Object.entries(stories).forEach(([title, story]) => {
    const choice = document.createElement('div');
    choice.classList.add('story-choice');
    const button     = document.createElement('button');
    button.innerText = title;
    button.onclick   = () => {
      runStory(story);
      focus.textContent = `^story{${title}}`;
    };
    const instruction = document.createElement('p');
    instruction.textContent = story.instruction;
    choice.append(button, instruction);
    buttonContainer.appendChild(choice);
  });
  const inspect = document.createElement('button');
  inspect.type = 'button';
  inspect.textContent = 'inspect last run';
  // Debug's happened face shows the last run's stages, each one's output.
  inspect.addEventListener('click', () => setDocumentMode('debug'));
  storyModeContainer.appendChild(inspect);

  if (parameters.initialStory && stories[parameters.initialStory]) {
    runStory(stories[parameters.initialStory]);
  }
}
