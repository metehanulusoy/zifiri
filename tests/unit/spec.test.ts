import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DIFFICULTY } from '../../src/data/game.ts';
import { MATERIALS } from '../../src/data/items.ts';
import { ENDLESS, LOADOUTS, NIGHTS } from '../../src/data/nights.ts';
import { GLARE, HEAT, LIGHTS, NOISE } from '../../src/data/player.ts';
import { RECIPES } from '../../src/data/recipes.ts';
import { STRUCTURES, type StructureKind } from '../../src/data/structures.ts';
import { WEAPONS, type WeaponId } from '../../src/data/weapons.ts';
import { ZOMBIES } from '../../src/data/zombies.ts';
import { tr } from '../../src/i18n/tr.ts';

/** The numbers players and helpers read in SPEC.md are the numbers of the game. */
const spec = readFileSync(new URL('../../SPEC.md', import.meta.url), 'utf8');

/** What a cell says now: without the mark for changes and without the number of the first text. */
const plain = (cell: string): string =>
  cell
    .replace('◆', '')
    .replace(/\(ilk metin:[^)]*\)/g, '')
    .trim();

/** The first number in a cell, written the Turkish way. */
const num = (cell: string): number =>
  Number(/\d+(?:\.\d{3})*(?:,\d+)?/.exec(cell)![0].replaceAll('.', '').replace(',', '.'));

/** The rows of the table whose head begins with these words, by the first cell. */
function table(...head: string[]): Map<string, string[]> {
  const lines = spec.split('\n');
  const cells = (line: string): string[] => line.split('|').slice(1, -1).map(plain);
  const at = lines.findIndex(l => l.startsWith('|') && head.every((h, i) => cells(l)[i] === h));
  expect(at, `the table ${head.join(' | ')}`).toBeGreaterThan(0);
  const rows = new Map<string, string[]>();
  for (let i = at + 2; lines[i]?.startsWith('|'); i++) {
    const [name, ...rest] = cells(lines[i]);
    rows.set(name, rest);
  }
  return rows;
}

const low = (key: string): string => tr[key as keyof typeof tr].toLocaleLowerCase('tr');

/** `8 odun, 6 metal` as the data has it. */
function cost(text: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const part of text.split(',')) {
    const [, n, name] = /^\D*(\d+) (.+)$/.exec(part.trim())!;
    const id = MATERIALS.find(m => low(`item.${m}`) === name);
    out[id ?? name] = Number(n);
  }
  return out;
}

describe('SPEC.md', () => {
  it('has the budgets of the nights', () => {
    const rows = [...table('Gece', 'Bütçe', 'Yeni tehdit')];
    expect(rows.map(([name, [budget]]) => ({ budget: num(budget), red: name.includes('Kızıl') }))).toEqual(NIGHTS);
    const [, base, grow] = /`(\d+) \* (1,\d+)\^\(gun - 10\)`/.exec(spec)!;
    expect({ base: Number(base), grow: num(grow) }).toEqual({ base: ENDLESS.redBase, grow: ENDLESS.grow });
  });

  it('has what the average player owns before each night', () => {
    const kind = (name: string): string =>
      (Object.keys(STRUCTURES) as StructureKind[]).find(k => tr[`build.${k}`] === name) ?? name;
    const blade = (name: string): string =>
      (Object.keys(WEAPONS) as WeaponId[]).find(k => tr[`item.${k}`] === name) ?? name;
    const rows = [...table('Gece', 'Duvar canı', 'Projektör').values()].map(r => [
      ...r.slice(0, 9).map(num),
      kind(r[9]),
      blade(r[10]),
    ]);
    expect(rows).toEqual(
      LOADOUTS.map(l => [
        l.wall,
        l.projectors,
        l.barbed,
        l.turrets,
        l.guards,
        l.ammo,
        l.shells,
        l.bandages,
        l.molotovs,
        l.wallKind,
        l.blade,
      ]),
    );
  });

  it('has the four difficulties', () => {
    const rows = [...table('Zorluk', 'Bütçe', 'Oyuncunun ve duvarların aldığı hasar').values()].map(r =>
      r.map(num),
    );
    expect(rows).toEqual(Object.values(DIFFICULTY).map(d => [d.budget, d.harm, d.buildSpeed, d.loot]));
  });

  it('has the lamps', () => {
    const names = {
      candle: 'Mum',
      flashlight: 'El feneri',
      torch: 'Meşale',
      campfire: 'Kamp ateşi',
      flare: 'İşaret fişeği',
      projector: 'Projektör',
      headlight: 'Araç farı',
      street: 'Sokak lambası hattı',
    } as const;
    const rows = table('Kaynak', 'Menzil (piksel)');
    for (const [id, name] of Object.entries(names) as [keyof typeof names, string][]) {
      const [range, , heat, peak, points] = rows.get(name)!;
      const l = LIGHTS[id];
      expect({ name, range: num(range), heat: num(heat), peak: num(peak), points: num(points) }).toEqual({
        name,
        range: l.range,
        heat: l.heat,
        peak: l.peak,
        points: GLARE.points[id],
      });
      if (l.cone < 360) expect(range).toContain(`${l.cone} derece`);
    }
  });

  it('has how far every sound carries', () => {
    const names: Partial<Record<keyof typeof NOISE, string>> = {
      crouch: 'Eğilerek yürüme',
      bow: 'Yay',
      walk: 'Yürüme',
      crowbar: 'Levye vuruşu',
      run: 'Koşu',
      nailgun: 'Çivi tabancası',
      generator: 'Jeneratör',
      doorBreak: 'Kapı kırma',
      glass: 'Cam kırma',
      engine: 'Motor',
      horn: 'Korna',
      talk: 'Konuşma',
      repair: 'Onarım',
      search: 'Arama',
      chop: 'Ağaç kesme',
      vault: 'Pencereden atlama, kapı açma',
      build: 'İnşa',
      bike: 'Bisiklet',
      garage: 'Garaj kepengi',
    };
    const both = new Map<string, number>();
    for (const [name, [a, second, b]] of table('Ses', 'Yarıçap (piksel)')) {
      both.set(name, num(a));
      both.set(second, num(b));
    }
    for (const [id, name] of Object.entries(names))
      expect({ name, far: both.get(name) }).toEqual({ name, far: NOISE[id as keyof typeof NOISE] });
    const gun = (name: string): number => both.get(name)!;
    expect([gun('Tabanca'), gun('Pompalı'), gun('Makineli tüfek'), gun('Dürbünlü tüfek')]).toEqual(
      (['pistol', 'shotgun', 'smg', 'sniper'] as const).map(id => (WEAPONS[id] as { noise: number }).noise),
    );
    expect(HEAT.fade).toBe(1 / 200);
  });

  it('has the dead', () => {
    const rows = [...table('Tür', 'Can', 'Hız').values()];
    const [walker, ...others] = Object.values(ZOMBIES);
    expect(rows).toHaveLength(others.length + 1);
    [walker, ...others].forEach((z, i) => {
      const [hp, speed, blow, walls, price, weight, day] = rows[i];
      const seen = [num(hp), num(speed), num(walls), num(price), num(day)];
      expect({ i, seen }).toEqual({ i, seen: [z.hp, z.speed, z.breaks, z.cost, z.firstDay] });
      if (z.damage > 0) expect(num(blow)).toBe(z.damage);
      if (z.weight > 0) expect(num(weight)).toBe(z.weight);
    });
  });

  it('has the weapons', () => {
    const rows = table('Silah', 'Hasar', 'Saniyede vuruş');
    for (const [name, [damage, rate, mag]] of rows) {
      const id = (Object.keys(WEAPONS) as WeaponId[]).find(k => tr[`item.${k}`] === name)!;
      expect(id, name).toBeDefined();
      const w = WEAPONS[id];
      if (w.type === 'melee') expect([name, num(damage), num(rate)]).toEqual([name, w.damage, w.rate]);
      else if (id === 'shotgun') expect(damage).toBe(`${w.pellets} × ${w.damage}`);
      else if (id !== 'flamer') {
        expect([name, num(damage), num(rate), num(mag)]).toEqual([name, w.damage, w.rate, w.mag]);
      }
    }
    expect(rows.size).toBe(Object.keys(WEAPONS).length);
  });

  it('has the structures and what they cost', () => {
    const rows = table('Yapı', 'Can', 'Malzeme');
    for (const [id, def] of Object.entries(STRUCTURES)) {
      const name = tr[`build.${id as StructureKind}`];
      const row = [...rows].find(([n]) => n.split(',')[0] === name)?.[1];
      expect(row, name).toBeDefined();
      expect({ name, hp: num(row![0]), cost: cost(row![1].replace('Her seviye için ', '')) }).toEqual({
        name,
        hp: def.hp,
        cost: def.cost,
      });
      expect([name, row![2]]).toEqual([name, def.bench === 0 ? 'Yok' : String(def.bench)]);
    }
  });

  it('has the recipes', () => {
    const rows = table('Ürün', 'Malzeme', 'Nerede');
    const places = ['Elde', 'Tezgâh 1', 'Tezgâh 2', 'Tezgâh 3', 'Revir', 'Revir, Doktor gerekir'];
    for (const r of RECIPES) {
      const name = low(`item.${r.makes}`);
      const wanted = r.n > 1 ? `${r.n} ${name}` : name;
      const row = [...rows].find(([n]) => n.toLocaleLowerCase('tr') === wanted)?.[1];
      expect(row, wanted).toBeDefined();
      const all = r.from ? { ...r.cost, [low(`item.${r.from}`)]: 1 } : r.cost;
      expect({ wanted, cost: cost(row![0]) }).toEqual({ wanted, cost: all });
      if (r.makes !== 'meal') expect([wanted, row![1]]).toEqual([wanted, places[r.at]]);
    }
  });
});
