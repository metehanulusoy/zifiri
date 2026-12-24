import type { Color } from '../data/palette.ts';
import { ink, Paint } from '../ui/art/paint.ts';
import { ICON_SIZE, iconPixels, type IconId } from '../ui/icons/index.ts';
import { parseIcon } from '../ui/icons/pix.ts';

/** Pictures that only the touch controls need, typed with the letters of the icons, see ui/icons/pix.ts. */
const TYPED = {
  /** Head over heels. */
  roll: `
....55555
..55.....55
.5.........5
5....hhh
5...hhXXOO..5
5...hXXOOOO.555
....XxO5OOO.55
.....xOOOOj..
......OOjjj.5
.5....jjjuu.5
..5.....uu.5
...55....55
.....5555`,
  crouch: `
......hhhh
.....hhhXX
.....hhXXX
.....hXXXx
...OOOOxx
..OOOOOO.xX
.OOO5OOOOXx
.OO5OOOO
.jOOOOjjj
.jjjjjjjjj
..jjj..jjj
..uuu..uuu
.uuuu.uuuu`,
  torchOn: `
..........*..*
.........*.*..
........*.*.*
.......466*.**
......44566*.
.....3444566
....3334444
...33R3344
..3333333
.3233333
.323333
..2233
...22`,
  /** Headlights of the truck. */
  beamOn: `
...22
..2QQ2.*.**.*
.2QccQ2
2QccQQQ2*.**.*
2QcQQQQ2
2QQQQQQ2*.**.*
2QQQQQQ2
2QQQQQQ2*.**.*
.2QQQQ2
..2QQ2.*.**.*
...22`,
  /** Out of the door of a car. */
  exit: `
...22222
..2DDDD2
.2D6DDD2
2D6DDDD2..5
22222222..55
2333333555555
23344335555555
2333333555555
23333333..55
23333333..5
22222222`,
  horn: `
..........MM
.........MqM
.BBB....MqqM
BRRRB..MqqqM
RCRRBMMqqqqM
RRRRBMqqqqqM
RRRRBMqqqqMM
BRRRB..MqqqM
.BBB....MqqM
.........MqM
..........MM`,
  brake: `
.R...444...R
R..444444..R
R.44....44.R
..4.555..4
.44.5..5.44
.44.555..44
.44.5....44
..4.5....4
R.44....44.R
R..444444..R
.R...444...R`,
  cross: `
RR.......RR
RRR.....RRR
.RRC...RRR
..RRC.RRR
...RRRRR
....RRR
...RRRRB
..RRB.RRB
.RRB...RRB
RRB.....RRB
RB.......RB`,
  tick: `
..........il
.........ill
........ill
i......ill
li....ill
lli..ill
.lliill
..llll
...ll`,
  spin: `
...5555...5
..555555.55
.55....55555
55......5555
5......55555
5
5..........5
55........55
.55......55
..55555555
...555555`,
  /** An eye, and which way it goes round the town. */
  camera: `
....666666
..666yyy6666
.666yyYYy6666
5666yY##y6665
.666yY##y666
..666yyy666
5....5555....5
5............5
55...5......55
.55.55.....55
..5555555555
...55.55555
....5`,
  pause: `
555..555
555..555
555..555
555..555
555..555
555..555
555..555
555..555
444..444`,
  map: `
ss...ccc...ss
sss.ccccc.sss
sGGscccccysss
GGGsccccyysss
sGsscBcBcyyss
ssssccBccsyys
ssGscBcBcssys
sGGGcccccGsss
ssGsccccGGGss
sss.ccccc.sss
ss...ccc...ss`,
  hammer: `
...4555
..444555
.34444455
..33444.55
...333ow
....3wow
.....wow
......wow
.......wow
........wow
.........uu`,
  book: `
.uwwwwwwwww
4uwwwwwwwwwU
.uwccccccwwU
4uwcuuuucwwU
.uwccccccwwU
4uwwwwwwwwwU
.uwwwwwwwwwU
4uwwwwwwwwwU
.uwwwwwwRwwU
4uwwwwwwRwwU
.uwwwwwwRwwU
..UUUUUURUU
........R`,
  fuse: `
......qq
.....qq
....qqq
...qqq
..qqqqqq
.....qqq
....qqq
...qqq
...qq
..qq
..q`,
} as const;
/** The same lamps without light. Taken from the lit ones, so nothing jumps when they are switched. */
const OUT = { torchOff: 'torchOn', beamOff: 'beamOn' } as const;
const UNLIT: Partial<Record<Color, Color>> = { snow: 'ash', bone: 'steel', cream: 'ash', lamp: 'steel' };
export type PictureId = keyof typeof TYPED | keyof typeof OUT;

const cache = new Map<string, Paint>();

/** One picture of 16 x 16 pixels with a dark border, either one of these or an icon of the interface. */
export function picture(id: PictureId | { icon: IconId }): Paint {
  const key = typeof id === 'string' ? id : 'icon ' + id.icon;
  let p = cache.get(key);
  if (p) return p;
  p = new Paint(ICON_SIZE, ICON_SIZE);
  if (typeof id === 'string') {
    const dark = id === 'torchOff' || id === 'beamOff';
    const { colors, soft } = parseIcon(TYPED[dark ? OUT[id] : id]);
    if (dark) colors.forEach((c, i) => (colors[i] = !c || soft[i] ? null : (UNLIT[c] ?? c)));
    colors.forEach((c, i) => {
      if (c && !soft[i]) p!.px[i] = ink(c);
    });
    p.outline(ink('ink'));
    colors.forEach((c, i) => {
      if (c && soft[i]) p!.px[i] = ink(c);
    });
  } else p.px.set(iconPixels(id.icon));
  cache.set(key, p);
  return p;
}
