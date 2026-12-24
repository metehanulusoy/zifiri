import { MARKS } from './marks.ts';

/** Small signs that stand beside words, so nothing has to be told by colour alone. */
export const SIGNS = {
  lock: `
..444
.4...4
.4...4
MMMMMMM
MqMMMMM
MMM#MMM
MMM#MMM
MMMMMMM
uuuuuuu`,
  check: `
.......N
......NN
N....NN
NN..NN
.NNNN
..NN`,
  cross: `
R....R
RR..RR
.RRRR
..RR
.RRRR
RR..RR
R....R`,
  warn: `
....q
...qqq
...q#q
..qq#qq
..qq#qq
.qqqqqqq
.qqq#qqq
qqqqqqqqq`,
  flame: `
...O
..OO
..OqO
.OqqO
OOqQqO
OqQQqO
OqQ6qO
.OqqO`,
  moon: `
..cccc
.ccc
ccc
ccc
ccc
.ccc...c
..cccccc
...cccc`,
  redMoon: `
..RRRR
.RRCRRR
RRRRRRRB
RCRRRRRB
RRRRCRRB
RRRRRRBB
.RRRRBB
..BBBB`,
  sun: `
....q
.q..q..q
...qqq
..qQQQq
qqqQQQqqq
..qQQQq
...qqq
.q..q..q
....q`,
  rain: `
...444
..45554
.4555554
455555554
.4444444
.y..y..y
y..y..y`,
  fog: `
.4444444
4
.55555555
.........5
..4444444
4
.5555555`,
  storm: `
...333
..34443
.3444443
344444443
.3333333
...qq
..qqq
...q
..q`,
  snow: `
...444
..45554
.4555554
455555554
.4444444
.6..6..6

..6..6`,
  heart: `
.RR.RR
RCRRRRB
RRRRRRB
RRRRRRB
.RRRRB
..RRB
...B`,
  drop: `
...y
..yyD
..yyD
.y6yyD
.y6yyD
.yyyyD
..DDD`,
  bread: `
..oooooo
.osoosoow
osoosooow
oooooooow
wwwwwwwww
.uuuuuuu`,
  sleep: `
yyyyy
...y
..y
.y....yyy
yyyyy...y
.......y
......yyy`,
  bolt: `
....qq
...qq
..qq
.qqqqq
...qq
..qq
.qq
.q`,
  person: `
..xxx
..xXx
..xxx
.jjjjj
jjjjjjj
x.jjj.x
..j.j
..u.u`,
  truck: `
RRRRRR.55
RCRRRR5yy5
RRRRRR5yyR
RRRRRRRRRR
B11BBBB11B
.11....11`,
  bike: `
..uu...4
...S...4S
..4SSSS.S
.4.S.S4.4.4
4...S.4..S.4
4..4..4....4
.44....4444`,
  home: `
....R
...RRR
..RRRRR
.RRRRRRR
..ccccc
..cwwcc
..cwwcc
..cwwcc`,
  sack: `
...uu
..wwww
...uu
..wwww
.wwoowww
wwowwwwww
wwwwwwwww
wwwwwwwwu
.uuuuuuu`,
  star: `
....q
....q
...qQq
qqqqQqqqq
.qqqqqqq
..qqqqq
..qq.qq
.qq...qq`,
  time: `
..55555
.5666665
566616665
566616665
566611165
566666665
.5666665
..55555`,
  hand: `
...X.X
.X.xXxX
.xXxxxx
.xxxxxxX
X.xxxxxx
xXxxxxxx
.xxxxxx
..xxxx`,
  bulb: `
..qqqq
.qQQqqq
qQQqqqqq
qQqqqqqq
.qqqqqq
..qqqq
...44
...33
...22`,
  plug: `
.4..4
.4..4
222222
233332
233332
.2222
..22
..2
..222`,
  shield: `
5555555
5yy4445
5yy4445
5yy4445
5444yy5
.544yy5
..5445
...55`,
  bang: `
RRR
RRR
RRR
RRR
.R

RRR
RRR`,
  slant: `
..55555
....555
...5555
..555.5
.555..5
555....
.5.....`,
  up: `
...5
..555
.55555
5555555
...5
...5
...5`,
  down: `
...5
...5
...5
5555555
.55555
..555
...5`,
  left: `
...5
..55
.555
5555555
.555
..55
...5`,
  right: `
...5
...55
...555
5555555
...555
...55
...5`,
  ...MARKS,
} as const satisfies Record<string, string>;

export type SignId = keyof typeof SIGNS;
