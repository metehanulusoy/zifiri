/**
 * Plays the second half of the story with real keys: the truck, a rescue, the tower, the samples, the laboratory,
 * the last night and every ending. Between two places the player is carried, everything else is pressed.
 *   node tools/story.ts [--seed 1234] [--address http://…] [--out folder] [--only truck,tower,…] [--workers 3]
 * Prints what the game answered and leaves a picture of every step.
 */
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, type Browser, type Page } from '@playwright/test';
import type * as Stage from './play/stage.ts';
import { pack, serve } from './lib/page.ts';

const { values } = parseArgs({
  options: {
    seed: { type: 'string', default: '1234' },
    address: { type: 'string', default: '' },
    out: { type: 'string', default: join(tmpdir(), 'zifiri-story') },
    only: { type: 'string', default: '' },
    workers: { type: 'string', default: '3' },
  },
});
mkdirSync(values.out, { recursive: true });

type Stages = typeof Stage;
type Look = ReturnType<Stages['look']>;

/** One game on one page: hands that press keys, eyes that read the state. */
class Walk {
  readonly page: Page;
  readonly name: string;
  readonly errors: string[] = [];
  private shots = 0;

  constructor(page: Page, name: string) {
    this.page = page;
    this.name = name;
    page.on('pageerror', e => this.errors.push(e.message));
    page.on('console', m => m.type() === 'error' && this.errors.push(m.text()));
  }

  /** Calls one of the functions of tools/play/stage.ts inside the page. */
  on<K extends keyof Stages>(name: K, ...args: Parameters<Stages[K]>): Promise<ReturnType<Stages[K]>> {
    return this.page.evaluate(
      ([name, args]) =>
        (window as never as Record<string, Record<string, (...a: unknown[]) => unknown>>).stage[name](...args),
      [name as string, args as unknown[]] as const,
    ) as Promise<ReturnType<Stages[K]>>;
  }

  look = (): Promise<Look> => this.on('look');

  /** A card that has been won opens by itself, and as long as it lies there no key reaches the world. */
  async cards(): Promise<void> {
    while ((await this.look()).screen === 'skills') {
      await this.page.waitForTimeout(700);
      await this.press('card-0');
    }
  }

  /** Carries the player to a place and turns his eyes to it. */
  async to(at: Stage.At, near = 12): Promise<void> {
    await this.cards();
    await this.on('carry', at[0], at[1], near);
    // The camera glides after him and leans towards the mouse, so the hand follows until both rest.
    let last = [0, 0];
    for (let k = 0; k < 40; k++) {
      const now = await this.on('pointAt', at[0], at[1]);
      if (Math.hypot(now[0] - last[0], now[1] - last[1]) < 0.5) break;
      last = [...now];
      await this.page.mouse.move(last[0], last[1]);
      await this.page.waitForTimeout(120);
    }
    await this.page.waitForTimeout(200);
  }

  async hold(key: string, seconds: number): Promise<void> {
    await this.page.keyboard.down(key);
    await this.page.waitForTimeout(seconds * 1000);
    await this.page.keyboard.up(key);
    await this.page.waitForTimeout(300);
  }

  /** Holds the key until the piece of work is done. Some of it is done at once. */
  async work(key: string): Promise<string> {
    await this.cards();
    const { does } = await this.look();
    const busy = async (): Promise<boolean> => (await this.look()).mode === 'act';
    let begun = false;
    await this.page.keyboard.down(key);
    for (let k = 0; k < 10 && !begun; k++) {
      await this.page.waitForTimeout(100);
      begun = await busy();
    }
    for (let k = 0; k < 200 && (await busy()); k++) await this.page.waitForTimeout(100);
    await this.page.keyboard.up(key);
    await this.page.waitForTimeout(300);
    // The card may have opened in the very moment of the press.
    return !begun && (await this.look()).screen === 'skills' ? this.work(key) : does;
  }

  async press(key: string): Promise<void> {
    await this.page.locator(`[data-key="${key}"]`).last().click();
    await this.page.waitForTimeout(500);
  }

  async words(): Promise<string> {
    return (await this.page.locator('.scr').allInnerTexts()).join(' ').replace(/\s+/g, ' ').trim().slice(0, 500);
  }

  async shot(what: string): Promise<void> {
    await this.page.screenshot({ path: join(values.out, `${this.name}-${++this.shots}-${what}.png`) });
  }

  say(text: string): void {
    console.log(`${this.name}: ${text}`);
  }

  /** Stops here when something is not as it has to be. */
  async must(what: string, ok: (s: Look) => boolean, patience = 3000): Promise<Look> {
    const end = Date.now() + patience;
    for (;;) {
      const s = await this.look();
      if (ok(s)) {
        this.say(`${what}: evet`);
        return s;
      }
      if (s.screen === 'skills') {
        await this.cards();
        continue;
      }
      if (Date.now() > end) {
        await this.shot('olmadi');
        const { quest, screen, does, day, over } = s;
        throw new Error(
          `${what}: HAYIR ${JSON.stringify({ quest, screen, does, day, over })} ${await this.words()}`,
        );
      }
      await this.page.waitForTimeout(100);
    }
  }
}

const E = 'e';

/** Battery, tyre and fuel into the truck, and off. */
async function truck(w: Walk): Promise<void> {
  await w.on('jump', 'drive');
  await w.on('give', 'carBattery');
  await w.on('give', 'tyre');
  await w.on('give', 'fuel', 4);
  await w.on('give', 'metal', 20);
  const { hood } = await w.on('truck');
  await w.to(hood);
  await w.shot('kaput');
  for (let i = 0; i < 14 && (await w.look()).vehicle < 0; i++) w.say(`iş: ${await w.work(E)}`);
  const before = await w.must('direksiyonda, motor çalışıyor', s => s.vehicle >= 0 && s.flags.truckRuns > 0);
  await w.hold('w', 2.5);
  await w.must('sürülüyor', s => Math.hypot(s.x - before.x, s.y - before.y) > 24);
  await w.shot('yolda');
  await w.hold(E, 0.3);
  await w.must('indi', s => s.vehicle < 0, 5000);
}

/** The operator is found, brought home and moves in; then the radio speaks. */
async function rescue(w: Walk): Promise<void> {
  await w.on('jump', 'operator');
  const who = (await w.on('person', 'radio'))!;
  w.say(`telsizci ${who.state}${who.hurt ? ', yaralı' : ''}`);
  await w.to(who.at);
  await w.must('konuşmak öneriliyor', s => s.does === 'people.talk' || s.does === 'people.carry');
  await w.work(E);
  await w.must('konuşuyor', s => s.screen === 'dialog');
  await w.shot('tanisma');
  w.say(await w.words());
  await w.press('o0');
  await w.must('geliyor', s => s.screen === null);
  await w.to(await w.on('home'), 14);
  await w.on('bring', who.id);
  await w.page.waitForTimeout(1500);
  if ((await w.look()).carrying >= 0) await w.hold(E, 0.8);
  await w.must('yerleşti', s => s.people > 0, 8000);
  await w.shot('evde');
}

/** Up to the mast with metal and parts, six loud seconds. */
async function tower(w: Walk): Promise<void> {
  await w.on('jump', 'tower');
  await w.on('give', 'metal', 20);
  await w.on('give', 'parts', 8);
  const [at] = await w.on('spots', 'tower');
  await w.to(at);
  await w.must('kule öneriliyor', s => s.does === 'event.do.tower');
  await w.shot('kule');
  await w.work(E);
  await w.must('kule çalışıyor', s => s.flags.tower === 1);
  await w.shot('onarildi');
  await w.must('sıradaki görev', s => s.quest !== 'tower');
}

/** Three glasses from the hospital, then the bench of the laboratory. */
async function lab(w: Walk): Promise<void> {
  await w.on('jump', 'samples');
  const list = await w.on('spots', 'sample');
  for (const [i, at] of list.entries()) {
    await w.to(at);
    await w.must(`örnek ${i + 1} öneriliyor`, s => s.does === 'event.do.sample');
    await w.work(E);
    await w.must(`örnek ${i + 1} alındı`, s => s.flags['sample' + (i + 1)] === 1);
  }
  await w.shot('ornekler');
  // Finding them is worth a card, and it opens a moment later.
  await w.page.waitForTimeout(2500);
  await w.must('sıradaki görev laboratuvar', s => s.quest === 'lab');
  const [at] = await w.on('spots', 'lab');
  await w.to(at);
  await w.must('panzehir öneriliyor', s => s.does === 'event.do.lab');
  await w.shot('laboratuvar');
  await w.work(E);
  await w.must('panzehir', s => s.flags.antidote === 1);
  await w.shot('panzehir');
}

/** The tenth dawn with several ways out: the player decides, reads the end and comes back to the title page. */
const ending =
  (choice: number, id: string) =>
  async (w: Walk): Promise<void> => {
    await w.on('jump', 'last');
    await w.on('flag', 'tower');
    await w.on('flag', 'antidote');
    await w.on('settle', 5, 6);
    await w.on('shield');
    await w.on('clock', 10, 5);
    await w.must('şafakta soru', s => s.screen === 'dialog', 60_000);
    await w.shot('secim');
    w.say(await w.words());
    await w.press('o' + choice);
    await after(w, id);
  };

async function after(w: Walk, id: string): Promise<void> {
  await w.must(`son: ${id}`, s => s.over === 'won' && s.ending === id);
  await w.must('son sayfası', s => s.screen === 'result', 8000);
  await w.page.waitForTimeout(1500);
  await w.shot('son');
  w.say(await w.words());
  await w.press('menu');
  await w.page.waitForFunction('window.zifiri.ui.current === "menu"');
  await w.shot('baslik');
  w.say(await w.words());
}

/** Nobody, no tower, no cure: the road is left. */
async function lonely(w: Walk): Promise<void> {
  await w.on('jump', 'last');
  await w.on('shield');
  await w.on('clock', 10, 5);
  await w.must('şafak', s => s.over === 'won', 60_000);
  await after(w, 'lonely');
}

/** Dying in the last night costs the night, not the game. */
async function lastDeath(w: Walk): Promise<void> {
  await w.on('jump', 'last');
  // The copy to begin again from is made when the last night begins.
  await w.on('clock', 10, 20, 60);
  await w.page.waitForTimeout(4000);
  await w.on('clock', 10, 22);
  await w.page.evaluate('window.zifiri.sim.s.player.hp = 0.5, window.zifiri.sim.s.player.infection = 99.9, 0');
  await w.must('ölüm sayfası', s => s.screen === 'death', 60_000);
  await w.page.waitForTimeout(1200);
  await w.shot('olum');
  w.say(await w.words());
  await w.press('again');
  const s = await w.must('onuncu akşam yeniden', q => q.day === 10 && q.mode !== 'dead' && q.screen === null, 8000);
  w.say(`gün ${s.day}, an ${s.t}`);
  await w.shot('yeniden');
}

/** Without an end: the tenth dawn is a dawn like any other. */
async function endless(w: Walk): Promise<void> {
  await w.page.goto(w.page.url().split('?')[0] + '?debug=1');
  await ready(w, false);
  await w.press('newgame');
  await w.shot('yeni-oyun');
  await w.press('mode-endless');
  await w.press('start');
  await w.page.waitForFunction('window.zifiri.sim && window.zifiri.ui.current === null');
  await w.must('sonsuz mod', s => s.story === 'endless');
  await w.on('shield');
  await w.on('clock', 10, 5);
  const s = await w.must('on birinci gün', q => q.day === 11, 60_000);
  w.say(`son yok: "${s.over}"`);
  await w.shot('gun-11');
}

let code = '';
/** Waits for the game and hangs the stage into the page. */
async function ready(w: Walk, plays: boolean): Promise<void> {
  await w.page.addStyleTag({ content: '#debug { display: none !important }' });
  await w.page.waitForFunction(plays ? 'window.zifiri?.sim' : 'window.zifiri?.ui.current === "menu"');
  await w.page.addScriptTag({ content: code });
  if (plays) await w.on('begin');
}

const PARTS: Record<string, { from: string; run: (w: Walk) => Promise<void> }> = {
  truck: { from: 'day=3&hour=9', run: truck },
  rescue: { from: 'day=5&hour=9', run: rescue },
  tower: { from: 'day=6&hour=9', run: tower },
  lab: { from: 'day=8&hour=9', run: lab },
  evacuation: { from: 'day=10&hour=9', run: ending(0, 'evacuation') },
  cure: { from: 'day=10&hour=9', run: ending(1, 'cure') },
  stay: { from: 'day=10&hour=9', run: ending(2, 'stay') },
  lonely: { from: 'day=10&hour=9', run: lonely },
  lastDeath: { from: 'day=10&hour=9', run: lastDeath },
  endless: { from: 'day=1&hour=9', run: endless },
};

async function run(browser: Browser, url: string, name: string): Promise<boolean> {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    locale: 'tr-TR',
    bypassCSP: true,
    serviceWorkers: 'block',
  });
  const w = new Walk(await context.newPage(), name);
  let why = '';
  try {
    await w.page.goto(`${url}?seed=${values.seed}&${PARTS[name].from}&debug=1`);
    await ready(w, true);
    await PARTS[name].run(w);
  } catch (e) {
    why = String(e).slice(0, 700);
  }
  for (const e of w.errors.slice(0, 5)) w.say(`hata: ${e}`);
  w.say(why === '' && w.errors.length === 0 ? 'TAMAM' : `OLMADI ${why}`);
  await context.close();
  return why === '' && w.errors.length === 0;
}

code = await pack('tools/play/stage.ts', 'stage', values.out);
const { url, stop } = values.address
  ? { url: values.address, stop: () => Promise.resolve() }
  : await serve(values.out, 5196);
const browser = await chromium.launch();
const names = values.only === '' ? Object.keys(PARTS) : values.only.split(',');
const results: boolean[] = [];
/** Each worker takes the next part of the story until none is left. */
const worker = async (): Promise<void> => {
  for (let name = names.shift(); name !== undefined; name = names.shift())
    results.push(await run(browser, url, name));
};
await Promise.all(Array.from({ length: Number(values.workers) }, worker));
await browser.close();
await stop();
console.log(`${results.filter(Boolean).length} / ${results.length}`);
process.exit(results.every(Boolean) ? 0 : 1);
