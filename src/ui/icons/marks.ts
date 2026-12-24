/** Marks for tools and jobs: what a button does, or what somebody is busy with. */
export const MARKS = {
  turn: `
..555.5
.5...55
5...555
5
5.....5
.5...5
..555`,
  gear: `
...44
.4.44.4
.444444
444..444
44....44
444..444
.444444
.4.44.4
...44`,
  trash: `
...33
3333333
.33333
.3434343
.3434343
.3434343
.3333333`,
  wrench: `
.44.44
.4...4
.44.44
..444
..444
..444
..444
.44.44
.44.44`,
  split: `
CCC.yyy
CCC.yyy
CCC.yyy
CCC.yyy
CCC.yyy`,
  dice: `
66666666
61666616
66666666
66611666
66611666
66666666
61666616
44444444`,
  key: `
.qqq
q...q
q...qqqqqq
q...q..q.q
.qqq...q.q`,
  pencil: `
.......RR
......5RR
.....MM5
....MqM
...MqM
..MqM
.oqM
.#o
#`,
  save: `
SSSSSSSS
S556655SS
S556655SS
S555555SS
SSSSSSSSS
S6666666S
S6444446S
S6666666S
SSSSSSSSS`,
  out: `
....5
...555
..55555
....5
....5
5...5...5
5.......5
555555555`,
  into: `
....5
....5
..55555
...555
....5
5.......5
5.......5
555555555`,
  repair: `
.222
24442
244442
.24.442
....oow
...oowu
..oowu
.oowu
oowu
.wu`,
  scavenge: `
..4444
.4yy..4
4y6....4
4y.....4
4......4
.4....4
..44444
......uu
.......uu`,
  rest: `
.6666....w
666666...w
uRRRRRRRRw
uRRRRRRRRw
uuuuuuuuuw
u........w`,
  map: `
55..44..5
5555445555
5R55445S55
55R5445S55
5R554455S5
5555445555
55..44..55`,
} as const satisfies Record<string, string>;
