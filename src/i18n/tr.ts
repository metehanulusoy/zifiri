import { core } from './tr/core.ts';
import { outdoors } from './tr/outdoors.ts';
import { people } from './tr/people.ts';
import { sound } from './tr/sound.ts';
import { story } from './tr/story.ts';
import { things } from './tr/things.ts';
import { town } from './tr/town.ts';
import { ui } from './tr/ui.ts';

/** Turkish is the reference language: its keys define what every other language must have. */
export const tr = { ...core, ...ui, ...things, ...town, ...outdoors, ...people, ...story, ...sound };

export type TextKey = keyof typeof tr;
export type Texts = Record<TextKey, string>;
