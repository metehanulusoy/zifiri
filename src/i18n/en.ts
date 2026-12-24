import { core } from './en/core.ts';
import { outdoors } from './en/outdoors.ts';
import { people } from './en/people.ts';
import { sound } from './en/sound.ts';
import { story } from './en/story.ts';
import { things } from './en/things.ts';
import { town } from './en/town.ts';
import { ui } from './en/ui.ts';
import type { Texts } from './tr.ts';

export const en: Texts = { ...core, ...ui, ...things, ...town, ...outdoors, ...people, ...story, ...sound };
