import type { MakeScreen, ScreenId } from '../types.ts';
import { makeAchievements } from './achievements.ts';
import { makeBag } from './bag.ts';
import { makeBuild } from './build.ts';
import { makeCredits } from './credits.ts';
import { makeDeath } from './death.ts';
import { makeDialog } from './dialog.ts';
import { makeMap } from './map.ts';
import { makeMenu } from './menu.ts';
import { makeNewGame } from './newgame.ts';
import { makeNotebook } from './notebook.ts';
import { makePause } from './pause.ts';
import { makeRadio } from './radio.ts';
import { makeResult } from './result.ts';
import { makeSettings } from './settings.ts';
import { makeSkills } from './skills.ts';
import { makeSlots } from './slots.ts';
import { makeSwitches } from './switches.ts';
import { makeTrade } from './trade.ts';

export const SCREENS: Partial<Record<ScreenId, MakeScreen>> = {
  menu: makeMenu,
  slots: makeSlots,
  newgame: makeNewGame,
  bag: makeBag,
  build: makeBuild,
  switches: makeSwitches,
  radio: makeRadio,
  map: makeMap,
  notebook: makeNotebook,
  result: makeResult,
  achievements: makeAchievements,
  settings: makeSettings,
  dialog: makeDialog,
  trade: makeTrade,
  skills: makeSkills,
  pause: makePause,
  death: makeDeath,
  credits: makeCredits,
};
