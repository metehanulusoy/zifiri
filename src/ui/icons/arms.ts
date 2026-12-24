import type { ItemId } from '../../data/items.ts';
import type { WeaponId } from '../../data/weapons.ts';

type Arms = WeaponId | 'molotov' | 'pipebomb' | 'clock' | 'flare' | 'silencer' | 'gunlight' | 'bigmag';

/** Weapons, thrown things and weapon parts. */
export const ARMS: Record<Arms & ItemId, string> = {
  crowbar: `
..........yyY
.........yyYYS
.........yY.YS
........yyS..S
........yY
.......yyS
......yyS
.....yyS
....yyS
...yyS
..yyS
.yyS
yYS
YS
YYS
.SS`,
  spiked: `
.......5..yyY
........5yyYYS
.....5..5yY.YS
......5.yyS55S
....5..5yY5..5
.....5.yyS.5
......yyS.5
.....RRS5
....RBS
...RRS
..yyS
.yyS
yYS
YS
YYS
.SS`,
  spear: `
............665
...........6544
..........65443
..........5443
.........wR43
........owuR
.......owu.R
......owu
.....owu
....owu
...owu
..owu
.owu
owu
wu`,
  machete: `
...........665
..........6654
.........66543
........66543
.......66543
......66543
.....66543
....66543
...66543
..#6543
.##543
1#1#3
.1#1
11#
1#`,
  axe: `
.......33
......3554
.....355443
.....RR5443u
.....BRRow443
......Bow4443
......owu.43
.....owu
....owu
...owu
..owu
.owu
owu
wu`,
  bow: `
...oo
.....owu
....5..owu
....5....wu
....5....owu
.wR.5.....wu
wRR5555555544
.wR.5.....w454
....5.....wu4
....5....owu
....5....wu
....5..owu
.....owu
...uu`,
  nailgun: `
.MMMMMMMMMM
MqqqqqqqMMMu
MqMMMMMMMMM344
MMMMMMMMMMM344
.uuuMMMuuuu
...M1M.33
...M1..53
...M11.35
..MMM..53
..MMu..33
.MMMu
.MMu
.uuu`,
  pistol: `
.44444444444
4555555555543
4433443333333
.222222222222
..wwu2.2
..owu22
.owwu
.owu
.wwu
.uu`,
  shotgun: `
.............55
............5443
...........5443
..........5443
.........5443
........5443
......wo443
.....woo43
....woow3
...uwow3
..u333u
.oow32
oowwu
owwu
wwu
.u`,
  smg: `

...3333333333
.355555555555555
.34444444444443
..23333333332
..233.323.332
.233..32..433
.23...32..433
......32..433
......32..433
..........343`,
  sniper: `
.............44
............443
......1....443
.....1y1..443
......1y1443
.......1y1w
......4431ow
.....4433wwu
....44322wu
...uow2.2
..uoww
.uowwu
uowwu
owwu
.uu`,
  flamer: `
.RR.OO
.RRROOR........O
RRCROOCR......OH
RRCROOCR.....OqH
RRRROORR....OqqO
RBRROORR22222qQq
RBRROORR11111OqO
RBRRBBRR11.1.HOH
RBRRBBRR1..1..H
.BBBBBB111.1
...1111..11`,
  molotov: `
........*
......O.*O
......qOq*
.....OqQQqO
......HqqH
.......66
.......5r
......N66N
......lNNf
.....lmNNNf
....lmNNNNNf
....lm5555Nf
....lm5555Nf
....llNNNNNf
.....ffffff`,
  pipebomb: `
.........*
........**+*
.........6
.......66
......6
....33333
...3454443
...RRRRRRb
...34544432
...34544432
...34544432
...RRRRRRb
...34544432
....33333`,
  clock: `
..RR.....RR
.RRRb333RRRb
.RRb.333.RRb
..b3444443b
..34666664b
.3466616664b
.4666616666b
.4666616666b
.4661111666b
.4666666666b
.3466666664b
..34666664b
..bbbbbbbbb
..bb....bb`,
  flare: `
.....+.*..+
......*q*
...+.qQQq.+
......QQO
.....OqqH
......RR
......5b
.....RRb
.....RRb
.....RRb
.....RRb
.....55b
.....RRb
.....RRb
.....111`,
  silencer: `

.4444444444
4333333333334
23555555555244
22333333333233
12222222222133
.1111111111`,
  gunlight: `
..222
..2322
.111111
1222222111....q
12333332221.qqQ
122222222216QQQq
122222222216QQq
011111122216QQQq
.0000001110.qqQ
.........0....q`,
  bigmag: `
...4444
..433332
..4M33M2
..4RR3322
..433332
..4M33M2
...433332
...4M33M2
...433333
....433332
....4M33M2
....4333332
.....444442
.....111111`,
};
