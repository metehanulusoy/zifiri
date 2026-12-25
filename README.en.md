# ZİFİRİ: The Last Switch

[Türkçe](README.md)

<a href="https://metehanulusoy.github.io/zifiri/">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/oyun.png" />
    <img src="docs/oyun.gif" width="800" alt="A rainy night: the floodlights go on, the horde leans on the fence, a petrol bomb goes off, the yard falls dark again" />
  </picture>
</a>

A mountain town without power: scavenge by day, then guard your light until morning.

### [Play now](https://metehanulusoy.github.io/zifiri/)

It runs in the browser, on a computer or a phone. Nothing to install, no account, no ads.

## The game

*Zifiri* is Turkish for pitch-dark. Ever since the switch went down in Karasis, every night has been that.

You have a crowbar and a fire station to sleep in. A day lasts 12 minutes. While it is light you search shops, houses and the school. Towards evening you come home, mend the barricades and set up lamps and traps. At night the horde arrives.

It all comes down to light. Zombies slow down in it and take more damage, and in the dark they are faster. But every lamp you burn and every noise you make also calls the ones further away. So each night asks the same question: how much light can you afford?

## What is in it

- **Ten days, four endings.** Every third night the sky turns red and the horde grows. On the tenth night the Shepherd comes.
- **Other ways to play.** An endless mode, a Daily Seed that gives everyone the same town for one day, and a Custom mode with your own rules. Four difficulties, and a single life if you want it.
- **A new town every time.** Eleven districts, buildings you can walk into and search, fog, rain, snow and storms. Give a friend your town code and you both play the same streets.
- **Ten kinds of zombies.** You cannot outrun a Runner, a Screamer calls the whole street, nobody should stand next to a Boomer, and the Shepherd's roar blows your fuse.
- **A base.** Barricades, steel walls, electric fences, spike pits, turrets, floodlights. When the generator cannot feed them all, you decide what goes dark first.
- **People.** Six of them are still alive in town. Find them and bring them home, and they stand guard, repair, craft and go scavenging. Let their spirits sink too low and they leave.
- **A pickup truck and a bicycle.** The truck needs a battery, a tyre and fuel. It is fast, and it is loud.
- **24 skills, 24 achievements** and 20 notes scattered around town.

The game saves itself at every dawn and when you close the tab, and picks up where you left off. There are three save slots, and a save can be written to a file and moved to another device. After the first visit it needs no internet, and it can be added to the home screen of a phone.

Blood, flashes and screen shake can be turned off. The settings also have sound captions, large text, a plain font, a left-handed layout, aim help, a slower game speed and keys you can change.

No cookies, no tracking. The game never contacts any address but its own, and your saves stay on your device.

## Controls

| | Keyboard and mouse | Gamepad |
| --- | --- | --- |
| Walk, aim | W A S D or arrows, mouse | Left stick, right stick |
| Hit, shoot, use what you hold | Left button | RT |
| Shove or throw | Right button | LT |
| Run, crouch, roll | Shift, C, space | L3, B, A |
| Search, pick up, open doors | E | X |
| Flashlight | F | D-pad up |
| Reload | R | Y |
| Bandage | G | R3 |
| Change what you hold | 1 to 6, wheel | D-pad left, right |
| Turn the camera | Z, X | LB, RB |
| Bag, build, map, notebook | Tab, B, M, J | View, then LB and RB |
| All floodlights on, off | Q | D-pad down |
| Fuse box | V | From the bag with LB and RB |
| Horn | H | Y, at the wheel |
| Pause | Esc | Menu |

On a phone the left thumb walks and the right thumb aims. Push a stick past its ring to run or to fire, and twist two fingers to turn the camera. Tap the fuse button to switch all floodlights, hold it for the fuse box. Everything else has a button on the screen.

## Run it yourself

You need [Node](https://nodejs.org) 22.18 or newer.

```sh
git clone https://github.com/metehanulusoy/zifiri.git
cd zifiri
npm ci
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Opens the game on the development server |
| `npm run build` | Writes the finished game to `dist/` |
| `npm run preview` | Serves `dist/` on your machine |
| `npm test` | Checks the rules without a browser |
| `npm run e2e` | Builds the game and plays it in Chromium and WebKit, desktop and phone size (on GitHub in Firefox as well) |
| `npm run sim -- --days 10 --runs 200` | Lets bots play the ten nights over and over, for the balance |
| `npm run lint` | Checks code and formatting |

`http://localhost:5173/?seed=1234&day=5&hour=22&debug=1` jumps straight into the fifth night of that town and shows measurements.

## Folders

```
src/data      every number of the balance: weapons, zombies, nights, recipes
src/core      randomness, saving, maths that gives the same result in every browser
src/world     builds the town
src/sim       the rules of the game, which also run without a screen
src/render    drawing and light, pixel by pixel
src/audio     sound and music made by code
src/input     keyboard, mouse, gamepad, touch
src/ui        menus
src/app       puts the parts together, saves, updates
src/i18n      texts in Turkish and English
tests         unit tests and the browser test
tools         bots, icons, font and measurements
lab           pages to try sound, menus and controls on their own
docs          architecture, decisions, balance and acceptance list, the last three in Turkish
```

There is no engine, no library and no stock art or sound. Everything you see and hear, the font included, comes from the code in this repository. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how it fits together.

## Contributing

Bugs and ideas have [their own forms](https://github.com/metehanulusoy/zifiri/issues/new/choose). If you want to write code, start with [CONTRIBUTING.md](CONTRIBUTING.md). [CHANGELOG.md](CHANGELOG.md) lists what changed in each version.

## Fiction and age

ZİFİRİ: The Last Switch is a work of fiction. The town of Karasis, its people and its institutions are invented; any resemblance to real people, places or institutions is coincidental.

Recommended for ages 13 and up: horror, stylised violence, mild blood and flashing lights. This is the developer's own advice, not an official rating.

## Licence

[MIT](LICENSE), © 2026 Metehan Ulusoy. The same licence covers drawings, sounds and texts.
