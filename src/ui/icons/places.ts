import type { RegionKey } from '../../data/regions.ts';

/** One small picture for every part of the town, for the map and lists of places. */
export const PLACES: Record<RegionKey, string> = {
  station: `
....RR
...RRRR
..RRqqRR
.RRqqqqRR
.RRRqqRRR
.RCRRRRRR
bbbbbbbbbb
.bb....bb`,
  market: `
RR66RR66RR
RR66RR66RR
RR66RR66RR
.R..6..R
.w......w
.wOiRqOiw
.oooooooo
.w......w`,
  houses: `
....T
...TTT..t
..TTTTT.t
.TTTTTTTt
TTTTTTTTT
.ccccccc
.cyycuuc
.cyycuuc
.ccccuuc`,
  school: `
.SSSS.SSSS
S6666S6666S
S6446S6446S
S6666S6666S
S6446S6446S
S6666S6666S
SSSSS.SSSSS
.....S`,
  forest: `
....g
...gGg
..gGGgg
...gGg
..gGGggg
.gGGggggg
ggggggggg
....u
....u`,
  industry: `
...33
.3.33.3
33333333
.333333
333..333
333..333
.333333
33333333
.3.33.3
...33`,
  teaFactory: `
4.......4
45555555
.4TTTT4
..CTTT
..CTTT
.4CTTT4
.CTTTTT
44444444
.333333`,
  hospital: `
NNNNNNNNN
NNN666NNN
NNN666NNN
N6666666N
N6666666N
N6666666N
NNN666NNN
NNN666NNN
NNNNNNNNN`,
  checkpoint: `
.3......3
RR66RR66RR
RR66RR66RR
.3......3
66RR66RR66
66RR66RR66
.3......3
333....333`,
  tower: `
.R..R..R
R..R.R..R
R..R#R..R
.R..4..R
....4
...4.4
...444
..4...4
..44444
.4.....4`,
  lab: `
..55555
...5.5
...5.5
..5..55
.5....55
.5eeeee5
5eeKeeee5
5eeeeKee5
.5555555`,
};
