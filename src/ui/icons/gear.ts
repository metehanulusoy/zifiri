import type { ItemId } from '../../data/items.ts';

type Gear =
  | 'flashcell' | 'candle' | 'torch' | 'coat' | 'vest' | 'bag28' | 'bag36'
  | 'carBattery' | 'tyre' | 'fuse' | 'book' | 'rod' | 'sample1' | 'sample2' | 'sample3' | 'cure'; // prettier-ignore

const vial = (a: string, b: string): string => `
.....2222
....233332
.....4664
.....D6.D
.....D6.D
.....D6.D
....y${a}${a}${a}${a}D
....y6${a}${b}${a}D
....y6${a}${a}${a}D
....y6${b}${a}${a}D
....5555555
....5M555M5
....5555555
....y${b}${b}${b}${b}D
.....DDDD`;

/** Light, clothes and things the story asks for. */
export const GEAR: Record<Gear & ItemId, string> = {
  flashcell: `
......55
.....4444
...MMMMMMMM
...MqMMMMMu
...MqMMMMMu
...111#1111
...12#11110
...12##1110
...121##110
...1211#110
...121#1110
...12111110
...12111110
...00000000`,
  candle: `
......q
......O
.....OqO
.....qQq
......#
....66665
....c6665
...cc6655
....c6665
....c6655
....c6665
.M..c6655
MuMMcccssMM
.MqqqqqqqqMu
..uuuuuuuuu`,
  torch: `
.......q
......Oq.O
.....OqqO
....HOqqqO
....OqQQqH
....HqQQqO
.....HqqH
.....uFFE
......FEE
......wou
......wou
......wou
......wou
......wou
.......u`,
  coat: `
.....FFFF
...FFu55uFF
..vvvFuuFvvV
.vvvvv55vvvvV
.viivvM5vvvvV
vvivvv55vvvVV
vvVvvvM5vvVvV
vvVvvv55vvVvV
vvVvvvM5vvVvV
vvVuuu##uuVvV
XXVvvvM5vvVXX
..Vvvv55vvV
..VVVVVVVVV`,
  vest: `
...222....222
...2332..2332
...33432234332
...3454333443
..34554444433
..34444444433
..32222222223
..3454444443
..3444444443
..3222222222
..3454444443
..3444444433
...33333333
....222222`,
  bag28: `
.....uuuu
....u....u
...wwwwwwww
..woooooooowu
..wowwwwwwwwu
..wwwwwwwwwwu
..uuuuMMuuuuu
..wwwwMMwwwwu
.wwowwwwwwowwu
.wwuuuuuuuuwwu
.wwuwowwwwuwwu
.wwuwwwwwwuwwu
.wwuuuuuuuuwwu
..uuuuuuuuuuu`,
  bag36: `
...RRRRRRRR
..RCRRRRRRRB
...uuuuuuuu
..NNNNNNNNNN
.NGGGGGGGGNNf
.NGNNNNNNNNNf
.NNMNNNNNNMNf
NNNuNNNNNNuNNf
NGNNNNNNNNNNGf
NGNffffffffNGf
NNNfGGGGGNfNNf
NNNfGNNNNNfNNf
NNNffffffffNNf
.ffffffffffff`,
  carBattery: `
..44......44
.RRR4....3SSS
.RRR......SSS
2222222222222
2333333333331
1111111111111
122222qq22210
12222qq222210
1222qqqqq2210
12222qqqq2210
122222qq22210
12222qq222210
1222qq2222210
0000000000000`,
  tyre: `
....111111
..1122222211
.122111111221
.12111331112
121133443311211
12113455431121
121345225431210
121342..2431210
121342..2431210
121345225431210
12113455431121
121133443311210
.121113311120
.1221111112210
..1122222211
....000000`,
  fuse: `
..........444
.........45543
........4555543
.......65455443
......66655443
.....66665543
....6O666653
...66qO66653
..46666O663
.4554666.3
45555463
45554443
.455443
..4443
...33`,
  book: `
..SSSSSSSSSS
.SYYYYYYYYYYS
.SYccccccccYS
.SYcSScSSccYS
.SYccccccccYS
.SYYYYYYYYYYS
.SYYYqqYYYYYS
.SYYqMMqYYYYS
.SYYqMMqYYYYS
.SYYYqqYYYYYS
.SYYYYYYYYYYS
.JSSSSSSSSSSJ
.J5555555555J
..JJJJJJJJJJ`,
  rod: `
............ow
...........o..5
..........w...5
.........o....5
........w.....5
.......o......5
......w.......5
.....o.......4
....w........4
...33........R
..3443.......6
..344w......4
..o33.......4.4
.uu..........44
uu`,
  sample1: vial('R', 'C'),
  sample2: vial('i', 'K'),
  sample3: vial('P', 'I'),
  cure: `
.....qqqq
....qMMMMq
.....4664
.....D6.D
.....D6.D
....D6..yD
...D6eeeeyD
...DeemeeeD
..D6eeeememD
..DeemeeeeeD
..DNNN66NNND
..DNN6666NND
..DNNN66NNND
...DeeeeeeD
....DDDDDD`,
};
