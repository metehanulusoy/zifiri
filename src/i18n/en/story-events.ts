import type { events as reference } from '../tr/story-events.ts';

export const events: Record<keyof typeof reference, string> = {
  'event.way.n': 'the north',
  'event.way.e': 'the east',
  'event.way.s': 'the south',
  'event.way.w': 'the west',

  'event.board': 'Jobs of the day',
  'event.board.d': 'Three jobs every morning: go to the flag and what lies there is yours. Until dusk.',
  'event.board.none': 'The board is empty. Wait for morning.',
  'event.job': 'Job of the day',
  'event.job.warn': 'Three flags on the map: go there, take it, keep it. Until dusk.',
  'event.job.line': '{region}: fetch {n} {item}',
  'event.job.done': 'Job done. {n} {item} in your bag.',
  'event.job.over': "Dusk. The day's jobs are off the board.",
  'event.do.job': 'Take the stash',

  'event.helicopter': 'Helicopter',
  'event.helicopter.d': 'Its noise gets the whole town on its feet. Be indoors when it passes.',
  'event.helicopter.eve':
    "The station's old radio crackled: helicopter through the valley tomorrow at noon, keep your heads down.",
  'event.helicopter.warn': 'You can hear a rotor, far off. Get under a roof.',
  'event.helicopter.over':
    'The helicopter is gone. The hordes went after the noise and left their own places half empty.',

  'event.aid': 'Aid drop',
  'event.aid.d':
    'It comes down on a parachute and marks its place with smoke. You are not the only one who can see smoke.',
  'event.aid.warn': 'A plane flew over, low, and dropped a crate. Look here: {region}.',
  'event.aid.land': 'The box is down. The horde can see that smoke too.',
  'event.aid.done': 'You have what was in the box. Now get away from it.',
  'event.do.aid': 'Open the box',

  'event.trader': 'Pedlar',
  'event.trader.d': 'He comes at noon and waits two minutes. Money is no good, goods for goods.',
  'event.trader.warn': 'Bells on the road. The pedlar is on his way to you.',
  'event.trader.here': 'The pedlar is here and has laid out his wares. He will not stay long.',
  'event.trader.leave': 'The pedlar has packed up. Safe travels to him.',
  'event.trader.short': 'That does not cover it. Add a little.',
  'event.trader.deal': 'Done. May it serve you well.',
  'event.trader.closed': 'The pedlar has packed up his wares.',
  'event.do.trade': 'Trade',

  'event.stranger': 'Wounded traveller',
  'event.stranger.d': 'Somebody has to be carried home, or left behind. Up to you, but look at the hands first.',
  'event.stranger.well':
    "Slumped against a wall, one leg tied up with a scarf. “Don't leave me here.” Two hands reach out to you.",
  'event.stranger.sick':
    "Slumped against a wall, one leg tied up with a scarf. “Don't leave me here.” One hand never comes out of the jacket.",
  'event.stranger.warn': 'A voice calls out: is anyone there? Look here: {region}.',
  'event.stranger.gone': 'The traveller has gone quiet. Up and gone, perhaps.',

  'event.fuse': 'Blown fuse',
  'event.fuse.d': 'Go to the generator and change the fuse by hand.',
  'event.fuse.warn': 'The lamps are flickering. The fuse will not take much more.',
  'event.fuse.now': 'The fuse has blown. Change it by hand at the generator.',

  'event.fog': 'Night of fog',
  'event.fog.d': 'Eyes are no use, ears are. That goes for them as well.',
  'event.fog.warn': 'Fog is coming up the valley. Trust your ears tonight.',
  'event.fog.now': 'The fog has settled on the town.',

  'event.horde': 'Wandering horde',
  'event.horde.d': 'It crosses the town from end to end and does not stop. Hide, or turn it with a noise.',
  'event.horde.warn': 'The ground is trembling. A great horde is coming from {way}.',
  'event.horde.past': 'The horde has left the town. You can breathe again.',

  'event.call': 'Call on the radio',
  'event.call.d': 'Somebody is asking for help. It may be true, it may be a trap.',
  'event.call.true.0':
    "A voice on the radio: “I'm here: {region}. No water left, table against the door. There's a candle in my window.”",
  'event.call.true.1':
    "A voice on the radio: “Low battery, so I'll be quick. I'm in a house ({region}) and my leg is no good. Look for the candle.”",
  'event.call.trap.0':
    "A voice on the radio: “Help, I'm here: {region}.” The same words, the same pause, over and over.",
  'event.call.trap.1':
    "A voice on the radio: “We're here, come: {region}.” Whatever you ask, the answer is the same, down to the breath.",
  'event.call.light': 'A light is blinking in a window: {region}.',
  'event.call.someone': 'Somebody is sitting under the window. Alive.',
  'event.call.nobody': 'Nobody home, only a tape turning on the table. There are footsteps outside.',
  'event.call.over': 'The call has broken off.',

  'event.safe': "The co-op's safe",
  'event.safe.d': 'It wants three digits. Each one is on a slip of paper in a different house.',
  'event.safe.known': 'Digits you have found: {d0} {d1} {d2}',
  'event.safe.warn': "A slip fell out of the notebook: three houses hold the code of the co-op's safe.",
  'event.safe.no': 'The handle did not move. Wrong code.',
  'event.safe.yes': 'The safe is open.',
  'event.safe.o0': 'Turn the handle',
  'event.safe.o1': 'Leave it',
  'event.do.safe': 'Enter the code',

  'event.fire': 'Fire',
  'event.fire.d': 'Part of the town is burning. Stay away from it, the light draws everything that walks.',
  'event.fire.warn': 'Smoke is rising: {region}. It will catch once it gets dark.',
  'event.fire.now': 'Fire: {region}. The sky has turned orange.',
  'event.fire.after': 'The fire is out. Fewer of them are left there: {region}.',

  'event.dog': 'Stray dog',
  'event.dog.d': 'Feed it and it comes to the base. At night it hears them long before you do.',
  'event.dog.warn': 'A dog is barking, and it sounds hungry: {region}.',
  'event.dog.joined':
    'The dog has finished its meal and set off for the base. From now on it hears them before you do.',
  'event.do.feed': 'Feed it',
  'event.do.feedNeed': 'The dog is hungry, you have no food',

  'event.birds': 'Silent birds',
  'event.birds.d': 'When the birds go silent you have one minute. Light off, door shut.',
  'event.birds.warn': 'All at once the birds have stopped.',
  'event.birds.now': 'Branches are cracking. Here they come.',

  'event.do.tower': 'Repair the tower',
  'event.do.towerNeed': 'The tower needs 20 metal and 8 parts',
  'event.goal.done': 'Crossed off in the notebook: {goal}',
  'event.tower.done': 'The tower is on the air. With the radio operator at the base, a helicopter can be called.',

  'event.do.sample': 'Take the sample',
  'event.sample.got': 'You have the sample. That makes {n} of 3.',
  'event.lab.open': "The battery of the laboratory's lock has run out. The door is open.",
  'event.do.lab': 'Prepare the cure',
  'event.do.labNeed': 'It takes all three samples',
  'event.lab.done': "The cure is ready. The Shepherd's bell will not gather anyone again.",

  'event.do.plant': 'Try the switch',
  'event.plant.alone': 'Not alone. The whole town has to light up at once.',
  'event.plant.ready': 'There is somebody for every street now. On the tenth morning you can lift this handle.',

  'event.do.note': 'Read',

  'event.do.listen': 'Listen to the radio',
  'event.do.listenOff': 'The radio has no power',
  'event.radio': 'Radio',
  'event.radio.d': 'Mostly static. Now and then a voice from somewhere.',
  'event.radio.news': 'News',
  'event.radio.weather': "Tomorrow's weather",
  'event.radio.calls': 'Calls',
  'event.radio.nocall': 'No calls today.',
  'event.radio.off': 'The radio has no power.',
  'event.radio.none': 'There is no working radio at the base.',
  'event.radio.sky.clear': 'Clear tomorrow.',
  'event.radio.sky.rain': 'Rain tomorrow. It covers the noise you make. Try to stay dry.',
  'event.radio.sky.fog': 'Fog tomorrow. You will not see far, and neither will they.',
  'event.radio.sky.storm': 'A storm tomorrow. While it thunders, nobody can tell a gun from the sky.',
  'event.radio.sky.snow': 'Snow tomorrow. Dress warmly and stay near a fire.',

  'event.radio.day.1':
    'Highland here. The lights of your town went out all at once last night. Is it a fault? Anyone who hears this, answer.',
  'event.radio.day.2':
    'Coast here. The buses made it, all thirty-four children are well. They keep asking after their teacher.',
  'event.radio.day.3':
    'Highland here. The sky will turn red this evening, and red makes them wild. Close your windows well.',
  'event.radio.day.4':
    'Coast here. The lamp on your tower is out and we cannot find you. Get the tower on the air and we will send a helicopter.',
  'event.radio.day.5':
    'Highland here. We heard a bell in the forest last night, and no sheep with it. If you see the shepherd, keep away.',
  'event.radio.day.6':
    'Coast here. Our doctor says three samples together would make a medicine. Red again tonight, take care.',
  'event.radio.day.7': 'Early snow on the heights. The flocks are coming down.',
  'event.radio.day.8': 'The snow has reached the town this year. Not even the old folk remember that.',
  'event.radio.day.9':
    'Highland here. Another red one tonight. The bell is on its way down to you, just so you know.',
  'event.radio.day.10':
    'Coast here. Every channel has gone quiet, everybody is listening for you. Give us a word in the morning.',
  'event.radio.more.0': 'Highland here. Smoke from three chimneys today. Last week it was one.',
  'event.radio.more.1': 'Coast here. We are mending the bridge and it is slow going. Hold on.',
  'event.radio.more.2': 'Nothing but static today. Sometimes that is good news too.',
  'event.radio.more.3': 'Highland here. The nights are drawing in, so cut your wood while it is light.',
  'event.radio.more.4': 'Coast here. The children have been drawing the town. In every picture the lights are on.',
  'event.radio.more.5': 'Highland here. We counted a horde going by, then we stopped counting. Look to your doors.',
};
