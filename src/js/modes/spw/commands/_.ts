import {runHelpCommand}                        from "./help";
import {runHomeCommand}                        from "./home";
import {runDemoCommand}                        from "./demo";
import {runAllCommand}                         from "./all";
import {runClickedCommand}                     from "./clicked";
import {runSaveCommand}                        from "./save";
import {runUnfreezeCommand}                    from "./unfreeze";
import {runFreezeCommand}                      from "./freeze";
import {runClusterCommand}                     from "./cluster";
import {runMinimalismCommand}                  from "./minimalism";
import {runScatterCommand}                     from "./scatter";
import {runLinkCommand}                        from "./link";
import {runBoneCommand}                        from "./bone";
import {runBaneCommand}                        from "./bane";
import {runBoonCommand}                        from "./boon";
import {runHonkCommand}                        from "./honk";
import {runBonkCommand}                        from "./bonk";
import {runBoofCommand}                        from "./boof";
import {runLoreCommand}                        from "./lore";
import {runFrameCommand, runUnframeCommand}    from "./frame";
import {toggleTimelineControls}                from "../../../ui/timeline-controls";
import {deleteSelectedNodes}                   from "../../../simulation/sketch";
import {getSelectedNodes}                      from "../../../simulation/selection";
import {getAllNodes}                            from "../../../simulation/nodes/data/selectors/multiple";
import {runTitleCommand}                       from "./title";
import {runDisplayNodesCommand}                from "./display-nodes";
import {runClearPageImageCommand}              from "./clear-page-image";
import {runClearCommand}                       from "./clear";
import {extendMenu, runMoreMenuOptionsCommand} from "./extended-menu";
import {runForcesCommand}                      from "./forces";
import {runSettleCommand, runShakeCommand}     from "./energy";
import {runCollisionRadiusCommand}             from "./collision-radius";
import {runSpwashiCommand}                     from "./spwashi";
import {runScaleCommand}                       from "./scale";
import {runArrangeCommand}                     from "./arrange";
import {runPruneCommand}                       from "./prune";
import {runNoCenterCommand}                    from "./no-center";
import {runCenterCommand}                      from "./center";
import {runGroupCommand}                       from "./group";
import {runSelectedCommand}                    from "./selected";
import {runUnlinkCommand}                      from "./unlink";
import {runSortCommand}                        from "./sort";
import * as sounds                             from "./sounds";
import {setDocumentMode}                       from "../../index";
import type {SpwCommandMap, SpwSideEffects}    from "../types";


const optionsCommand = (sideEffects: SpwSideEffects): void => {
  sideEffects.valueStrings.push(...Object.keys(commands).filter(key => ![
    'options',
    'clear',
    'save',
    'home',
    'help',
  ].includes(key)).map(key => key + '\n'));
  sideEffects.nextDocumentMode = 'spw';
};

export const commands: SpwCommandMap = {
  'home':           () => runHomeCommand(),
  'clear':          () => runClearCommand(),
  'save':           () => runSaveCommand(),
  'freeze':         () => runFreezeCommand(),
  'unfreeze':       () => runUnfreezeCommand(),
  'unfix':          () => runUnfreezeCommand(),
  'center':         () => runCenterCommand(),
  'no center':      () => runNoCenterCommand(),
  'enable sounds':  () => sounds.runEnableSoundsCommand(),
  'disable sounds': () => sounds.runDisableSoundsCommand(),
  'sort':           sideEffects => runSortCommand(sideEffects),
  'unlink':         sideEffects => runUnlinkCommand(sideEffects),
  'prune':          sideEffects => runPruneCommand(sideEffects),
  'group':          sideEffects => runGroupCommand(sideEffects),
  'help':           sideEffects => runHelpCommand(sideEffects),
  'spwashi':        sideEffects => runSpwashiCommand(sideEffects),
  'color':          sideEffects => runScaleCommand(sideEffects),
  'forces':         sideEffects => runForcesCommand(sideEffects),
  'cr':             sideEffects => runCollisionRadiusCommand(sideEffects),
  'selected':       sideEffects => runSelectedCommand(sideEffects),
  'all':            sideEffects => runAllCommand(sideEffects),
  'clicked':        sideEffects => runClickedCommand(sideEffects),
  'cluster':        sideEffects => runClusterCommand(sideEffects),
  'scatter':        sideEffects => runScatterCommand(sideEffects),
  'arrange':        sideEffects => runArrangeCommand(sideEffects),
  'demo':           sideEffects => runDemoCommand(sideEffects),
  'link':           sideEffects => runLinkCommand(sideEffects),
  'title':          sideEffects => runTitleCommand(sideEffects),
  'minimalism':     () => runMinimalismCommand(),
  'boon':           () => runBoonCommand(),
  'bane':           () => runBaneCommand(),
  'bone':           () => runBoneCommand(),
  'honk':           () => runHonkCommand(),
  'bonk':           () => runBonkCommand(),
  'boof':           () => runBoofCommand(),
  'lore':           () => runLoreCommand(),
  'frame':          () => runFrameCommand(),
  'unframe':        () => runUnframeCommand(),
  'nodesonly':      () => runDisplayNodesCommand(),
  'noimage':        () => runClearPageImageCommand(),
  'ws':             () => document.body.toggleAttribute('data-ws-visible'),
  'timeline':       () => toggleTimelineControls(),
  'settle':         () => runSettleCommand(),
  'shake':          () => runShakeCommand(),
  'delete':         () => deleteSelectedNodes(),
  'pin':            () => {
    const targets = getSelectedNodes().length > 0 ? getSelectedNodes() : getAllNodes();
    for (const node of targets) {
      node.fx = node.x;
      node.fy = node.y;
    }
  },
  'release':        () => {
    const targets = getSelectedNodes().length > 0 ? getSelectedNodes() : getAllNodes();
    for (const node of targets) {
      node.fx = undefined;
      node.fy = undefined;
    }
  },
  'fling':          () => {
    const targets = getSelectedNodes().length > 0 ? getSelectedNodes() : getAllNodes();
    for (const node of targets) {
      node.vx = (Math.random() - 0.5) * 30;
      node.vy = (Math.random() - 0.5) * 30;
      node.fx = undefined;
      node.fy = undefined;
    }
  },
  'orbit':          () => {
    const targets = getSelectedNodes().length > 0 ? getSelectedNodes() : getAllNodes();
    for (const node of targets) {
      node.spin = (node.spin ?? 0) + 0.3;
    }
  },
  'region':         () => {
    const region: import("../../../../ts/types/global").FactshiftRegion = {
      id: `region-${Date.now()}`,
      title: 'region',
      x: (window.innerWidth / 2) - 100,
      y: (window.innerHeight / 2) - 100,
      width: 200,
      height: 200,
      effects: { friction: 1 },
    };
    (window.spwashi.regions ??= []).push(region);
  },
  [extendMenu]:     () => runMoreMenuOptionsCommand(),

  'options': optionsCommand
};

// Register mode-switch commands for modes not in the default menu
const additionalModes = ['map', 'filter', 'query'];
for (const mode of additionalModes) {
  commands[`mode ${mode}`] = () => {
    setDocumentMode(mode, false, true);
  };
}
