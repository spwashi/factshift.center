import { menuHandler } from "./menuHandler";
import {addHandler}             from "./addHandler";
import {atHandler}              from "./atHandler";
import {
  alphaHandler,
  alphaDecayHandler,
  alphaTargetHandler,
  centerStrengthHandler,
}                               from "./alphaHandler";
import {boxHandler}             from "./boxHandler";
import {chargeHandler}          from "./chargeHandler";
import {collisionRadiusHandler} from "./collisionRadiusHandler";
import {colorHandler}           from "./colorHandler";
import {fontSizeHandler}        from "./fontSizeHandler";
import {nameHandler}            from "./nameHandler";
import {nodeQueueHandler}       from "./nodeQueueHandler";
import {radiusHandler}          from "./radiusHandler";
import {sizeHandler}            from "./sizeHandler";
import {sortHandler}            from "./sortHandler";
import {superpowerHandler}      from "./superpowerHandler";
import {urlHandler}             from "./urlHandler";
import {velocityDecayHandler}   from "./velocityDecayHandler";
import {selectHandler}          from "./selectHandler";
import {modeHandler}                from "./modeHandler";
import {layerHandler}               from "./layerHandler";
import {dimensionalForceHandler}    from "./dimensionalForceHandler";
import {sceneHandler, frameHandler} from "./sceneHandler";
import {massHandler}                from "./massHandler";
import {spinHandler}                from "./spinHandler";
import {regionHandler}              from "./regionHandler";
import type {SpwHandlerMap}     from "../types";

export const patternsAndHandlers: SpwHandlerMap = {
  menu:              menuHandler,
  mode:              modeHandler,
  layer:             layerHandler,
  dimensionalForce:  dimensionalForceHandler,
  scene:             sceneHandler,
  frameSave:         frameHandler,
  at:              atHandler,
  add:             addHandler,
  alpha:           alphaHandler,
  alphaDecay:      alphaDecayHandler,
  alphaTarget:     alphaTargetHandler,
  centerStrength:  centerStrengthHandler,
  box:             boxHandler,
  charge:          chargeHandler,
  velocityDecay:   velocityDecayHandler,
  nodeQueue:       nodeQueueHandler,
  collisionRadius: collisionRadiusHandler,
  radius:          radiusHandler,
  superpower:      superpowerHandler,
  url:             urlHandler,
  color:           colorHandler,
  size:            sizeHandler,
  sort:            sortHandler,
  name:            nameHandler,
  fontSize:        fontSizeHandler,
  select:          selectHandler,
  mass:            massHandler,
  spin:            spinHandler,
  region:          regionHandler
};
