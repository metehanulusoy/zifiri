import { ends } from './story-ends.ts';
import { events } from './story-events.ts';
import { guide } from './story-guide.ts';
import { notes } from './story-notes.ts';

/** Texts: story. Keys must match the other language exactly. */
export const story = { ...notes, ...events, ...ends, ...guide } as const;
