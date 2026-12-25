import type { ItemId } from '../../data/items.ts';

type Goods =
  | 'wood' | 'metal' | 'parts' | 'cloth' | 'fuel' | 'chem'
  | 'ammo9' | 'shells' | 'rifle' | 'nails' | 'arrows'
  | 'bandage' | 'medkit' | 'antibiotic' | 'food' | 'meal' | 'water' | 'tea'; // prettier-ignore

/** Materials, ammunition, medicine and food. */
export const GOODS: Record<Goods & ItemId, string> = {
  wood: `
....uwwwwwww
...ussowwwwwu
..usooswwwuwu
..usoosuwwwwu
..uussuwwwwuu
.uwwwwuuwwwwwwu
ussowwwussowwwwu
usooswwusooswwwu
usooswuusooswwuu
uussuuuuussuuuuu
.uuuuu..uuuuuu`,
  metal: `
...........4554
..........45543
.........455432
........455432
.......455432
......45#432
.....455432
....455432
...45#432
..455432
.455432
.33432
.2222`,
  parts: `
.....44
..4.4444.4
..44433444
...433333344
.4433..33334
.443....334
.443....334
.4333..3333
..43333333
..33333333.555
..3.3333.35..25
.....33..5.M..25
.........5....25
..........5..25
...........222`,
  cloth: `
..555555555
.5BB55BB5555
5BB55BB55BB54
555555555555BB
444444444444BB
5BB55BB55BB5454
555555555555454
5BB55BB55BB5BB4
444444444444BB
.44444444444444`,
  fuel: `
....2222
...2....2.bb
..BRRRRRRBbb22
.BRRRRRRRRBb.2
.BRBBBBBBRBb
.BRRBBBBRRBb
.BRBRBBRBRBb
.BRBBRRBBRBb
.BRBBRRBBRBb
.BRBRBBRBRBb
.BRRBBBBRRBb
.BRBBBBBBRBb
.BBBBBBBBBbb
..bbbbbbbbb`,
  chem: `
....4554
....4664
.....DD
....D66D
....D6.D
....D6.D
...D6...D
...D6...D
..D6eeeeeD
..Deemeeee
.DeeeeemeeD
.DemeeeeeeD
.DeeeemeeeD
..DDDDDDDD`,
  ammo9: `
.54.......54.
5443......5443
5443..54..5443
MqMw.5443.MqMw
MqMw.5443.MqMw
MqMw.MqMw.MqMw
MqMw.MqMw.MqMw
uuuu.MqMw.uuuu
MqMw.MqMw.MqMw
uuuu.uuuu.uuuu
.....MqMw
.....uuuu`,
  shells: `
..RRRR
.RRCRBb
.RRCRBb..RRRR
.RRCRBb.RRCRBb
.RRCRBb.RRCRBb
.RRCRBb.RRCRBb
.RRCRBb.RRCRBb
.MMqMMu.RRCRBb
.MMqMMu.RRCRBb
.uuuuuu.MMqMMu
........MMqMMu
........uuuuuu`,
  rifle: `
..T
..T.....T
.CTt....T
.CTt...CTt
.CTt...CTt
.MMw...CTt
.MqM...MMw
MMqMw..MqM
MqqMw.MMqMw
MqqMw.MqqMw
MqqMw.MqqMw
MqqMw.MqqMw
uuuuu.MqqMw
MqMMw.uuuuu
uuuuu.MqMMw
......uuuuu`,
  nails: `
.4554
..34.....4554
..34......34
..34..455434
..34...34.34
..34...34.34
..34...34.34
..34...34.34
..34...34.34
...3...34.34
.......34..3
.......34
........3`,
  arrows: `
.........4554
..........455
.........4w54
........w..4.455
.......w....4454
......w....w..4
.....w....w
....w....w
.R.w....w
RRw...Rw
.RRR.RRw
RRR...RRR
.R...RRR
......R`,
  bandage: `
....55555
..5566655554
.56655566554
.5654..45654
.564....4654
.5654..45654
.56655566554
.5556665555455
..555555554655
...444444.5655
.........5655
.......55655
......55655
.......4444`,
  medkit: `
....2222
...2....2
.nNNNNNNNNNNNf
nNNNNNNNNNNNNf
NNNNN6666NNNNf
NNNNN6666NNNNf
NNN66666666NNf
NNN66666666NNf
NNN66666666NNf
NNNNN6666NNNNf
NNNNN6666NNNNf
NNNNNNNNNNNNNf
.fffffffffffff`,
  antibiotic: `
.........RRRR
.......RRCCRRB
......RRCRRRRB
.....RRCRRRRBB
.....RRRRRRBB
....55RRRRBB
...5665RRBB
..56655RBB
.56655555B
.56555554
.55555544
.5555544
..444444`,
  food: `
......l...www
.4445.Gl.wopow
.45554lG.woopw
.RRRRbGl.wpoow
.RcBcblGlwoowU
.RcccbGlGwoopw
ccscscscscscso
csssssssssssow
csssssssssssow
cssssssssssoow
csssssssssooow
cssssssssoooow
cssssssssoooww
.sooooooooowww`,
  meal: `
.....'...'
....'...'
.....'...'
......'...'
.....'...'
.TTTTTTTTTTTT
TOOoOOMOOoOOOT
TOMOOoOOOMOOOT
4TTTTTTTTTTTT3
.455555555554
.445555555543
..4445555443
....333333`,
  water: `
.....SSS
.....SSS
.....DDD
....y66yD
...yy6yyyD
...y6yyyyD
...y6yyyyD
...SSSSSSS
...S66SSSS
...SSSSSSS
...y6yyyyD
...y6yyyyD
...yyyyyYD
....DDDDD`,
  tea: `
.....'..'
....'..'
.....'..'

...y6yyyyyy
...y6TTTTTy
....yTTTTy
....yTCTTy
....yTCTTy
...yTTCTTTy
...yTTTTTTy
....yBBBBy
.555yyyyyy555
..5666666665
....444444`,
};
