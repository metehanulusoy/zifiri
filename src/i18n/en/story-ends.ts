import type { ends as reference } from '../tr/story-ends.ts';

export const ends: Record<keyof typeof reference, string> = {
  'event.ending': 'The tenth dawn',
  'event.ending.d': 'The night is over, and more than one road lies open. Which one will you take?',

  'ending.ways': 'Ways out in doubt',
  'ending.onward': 'Go on in Endless',
  'ending.onward.d': 'The same town goes on from the eleventh morning, with no last day.',
  'ending.eve': 'If you leave for the main menu, the save stays on the tenth evening.',

  'ending.evacuation': 'Evacuation',
  'ending.evacuation.d':
    "At first light the radio crackled, and then it spoke: Tower, we can see you. When the rotor filled the valley nobody ran. Everyone looked up. The helicopter came down outside the door in a cloud of dust, leaves and the ash of ten nights. You put everyone on board and climbed in last. From the air you looked back once: the barricades, the dark floodlights, the grocer's door left open. The tower grew small behind you with its lamp still burning, because this time the right people had seen it. Is anyone left down there, the pilot asked. You listened for a long while. We will be back, you said. Leave the light on.",
  'ending.evacuation.line': 'The tower is repaired and the operator is at the base.',
  'ending.evacuation.gone': 'The radio operator is gone. Nobody is left who could call the helicopter.',
  'ending.evacuation.cook':
    '{name} walked into the camp kitchen on the first day. By evening the queue was long and nobody minded.',
  'ending.evacuation.farmer':
    '{name} carried the seed jars on the way out. The first shoot came up in spring, on a window sill.',
  'ending.evacuation.mechanic':
    '{name} listened to the engine all the way, and had a word with the pilot after landing.',
  'ending.evacuation.doctor': '{name} went straight to work. The first full night of sleep came a week later.',
  'ending.evacuation.marksman': '{name} put the rifle down. By winter it was only paper targets again.',
  'ending.evacuation.radio':
    '{name} kept the headphones on. On the third evening there was a voice in them, a familiar one.',
  'ending.evacuation.stranger': '{name} travelled on. A week later a card came: I am well.',
  'ending.evacuation.dead': 'One seat in the helicopter was left empty for {name}.',
  'ending.evacuation.dog': 'The dog was in the helicopter before anyone else.',

  'ending.cure': 'The Cure',
  'ending.cure.d':
    "As the sky paled the bell rang once more, then fell silent. The walkers in the square stopped and looked at each other, as if they had forgotten whom to follow. Three samples, one sleepless night and two steady hands: the little bottle had done its work. Towards noon somebody spoke. He asked whether the dough had turned. By evening ten remembered their names, the next day fifty. The shepherd's daughter hung the bell over the spring, because it had nobody left to call. The town will be a long time healing. Nobody asked about the nights, and you did not tell. But that morning the windows opened one by one, and for once nobody was afraid of the light.",
  'ending.cure.line': 'Three samples came together, and the cure is ready.',
  'ending.cure.cook': '{name} set up a cauldron of soup in the square. Those who woke came for the smell first.',
  'ending.cure.farmer': '{name} went back to the tea gardens in spring. That year the whole town picked together.',
  'ending.cure.mechanic': "{name} got the engines running one after the other, and saved the plant's for last.",
  'ending.cure.doctor': '{name} sent the notes to ten hospitals and forgot to sign them.',
  'ending.cure.marksman': '{name} hung the last cartridge on the wall. Never fired, if anyone asks.',
  'ending.cure.radio': '{name} read the same words on every channel: The bell is silent, you can come home.',
  'ending.cure.stranger': '{name} stayed in town. Nobody says traveller any more.',
  'ending.cure.dead':
    '{name} did not live to see that morning. The first water at the spring was poured for that name.',
  'ending.cure.dog': 'The dog sniffed at every one of them as they woke, and forgave them all.',

  'ending.stay': 'Staying',
  'ending.stay.d':
    "A light is dangerous for as long as it is alone. It took ten nights to learn that. Before dawn somebody went to every street, one with a spanner, one with wire, one with nothing but hope. In the plant by the lake a jacket still hung on its hook. You took the oiled handle in both hands and lifted. The turbine woke first, then the whole town lit up at once: the bakery sign, the school corridor, the kitchens of empty houses. The horde looked for somewhere to run, found nowhere, and slowed to a stop. The loudspeaker crackled: Attention, please. Power has been restored. Good morning. On the radio an old voice said: I saw it. It's lit.",
  'ending.stay.line': 'The base is at level five and six people live there with you. One for every street.',
  'ending.stay.few': 'Fewer than six people are left in town. If you mean to stay, take in whoever comes along.',
  'ending.stay.gone': 'Too few people are left to light the town again.',
  'ending.stay.cook': '{name} opened the restaurant again, and sent nobody a bill on the first day.',
  'ending.stay.farmer': '{name} made the vegetable beds longer until they reached the square.',
  'ending.stay.mechanic': '{name} heard the turbine and wept. Then came a look at the oil.',
  'ending.stay.doctor': '{name} turned down the transfer. There is always a lamp on over that door.',
  'ending.stay.marksman': '{name} got the skis out when the first snow fell.',
  'ending.stay.radio': '{name} lights the lamp on the tower every evening. It is not the only one any more.',
  'ending.stay.stranger': '{name} moved into one of the empty houses and put a name on the door.',
  'ending.stay.dead': 'For {name}, the light in one window was left on all that night.',
  'ending.stay.dog': 'The dog does not bark at night. It sleeps now.',

  'ending.lonely': 'Lonely Dawn',
  'ending.lonely.d':
    'On the tenth morning nobody came. No rotor, no bell, no knock. You put the crowbar on your shoulder and pulled the door shut behind you. You did not lock it. Somebody may need the roof. In the market you nodded to the empty grocery and left a list of what you had taken. The road was clear to the sign at the edge of town, its red line shining in the sun. You looked back: ten nights, more darkness than you could count, and a town still standing. The switch is still there, its handle oiled. One day somebody will lift it. Maybe you. You walked on without a light, because it was morning.',
  'ending.lonely.line': 'The road is open. All that is left is to walk.',
  'ending.lonely.cook': '{name} wrapped up some bread for your journey, and stayed.',
  'ending.lonely.farmer': '{name} could not leave the seeds. Write when it is spring, were the words at the door.',
  'ending.lonely.mechanic': '{name} came along as far as the sign. Leave the engine to me, and that was goodbye.',
  'ending.lonely.doctor': '{name} will not go while there are patients. There was a packed bag for you, though.',
  'ending.lonely.marksman': '{name} stood on the roof until you were out of sight.',
  'ending.lonely.radio': '{name} wrote the frequency down for you, and still calls you at night.',
  'ending.lonely.stranger':
    '{name} walked beside you for a while. Where the road forked, there was a wave, and then the left turn.',
  'ending.lonely.dead': '{name} stayed in the town. You were the one who wrote that name on the wall.',
  'ending.lonely.dog': 'The dog came after you. So you were not alone after all.',
};
