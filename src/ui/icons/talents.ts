import type { SkillId } from '../../data/skills.ts';

/** One small picture for each skill, printed on its card. */
export const TALENTS: Record<SkillId, string> = {
  quickHands: `
......XX.XX
.....XxXxXxXX
.....XxXxXxXxX
.....XxXxXxXxX
.XX..XxXxXxXxX
.XxX.XxxxxxXxX
..XxXXxxxxxxxX
...XxxxxxxxxxX
44..XxxxxxxxX
...4.XxxxxxxX
444...XxxxxX
...44.jjjjjj
4444..jjjjjj
......JJJJJJ`,
  coldEye: `

.....111111
...116666611
..166yyyy6661
.166yYYYYy6661
166yYY##YYy6661
166yY#66#Yy6661
.66yY####Yy661
..166yYYy6661
...116666611
.....111111

..y....y...y
.yyy..yyy.yyy
..y....y...y`,
  shove: `
.......XX
.......XxX..4
.......XxX....4
.......XxX.4
jj..XX.XxX...444
jjjjXxXxxX
jjjjxxxxxX.44444
jjjjxxxxxX
jj..XxxxxX...444
.......xxX.4
.......xX.....4
............4`,
  fastMag: `
......5
......55
..5555555
.5....55.555
5.....5..5445
5...111..4M44
5...1M1..4RR3
....1R1..4M33
....1M1..4M33
....1R1..4M33
....1M1.5444.
....111..5..5
.....555....5
....55555555
.....55
......5`,
  lastBreath: `

.CC...CC
CRRC.CRRR
RCRRRRRRRB
RCRRRRRRRB
RRRR5RRRRB
5555545R555555
.RRR4R54RB
..RRRR5RB
...RRRRB
....RRB
.....B`,
  wideSwing: `
.......444
....44....44
..44........4
.4.....66...4
......6654
.....6654....4
....6654.....4
...6654.....4
..#654......4
.1#54......4
1#1.......4
.11.....44
.....444`,
  softStep: `
...FFF
..FFFFF
..FFFFFE
..FFFFFE
...FFFEE.FFF
...FFFE.FFFFF
........FFFFFE
...FFE..FFFFFE
...FFE...FFFEE
....E....FFFE

.........FFE
.........FFE
..........E`,
  nightEyes: `
.qqqq
qqq....6
qq....
qqq......6.
.qqqq
..qq
.....55555
...55MMMM555
..55MM##MM555
.55MM####MM555
..55MM##MM555
...55MMMM555
.....55555`,
  smallStomach: `
............4
.44.........4
4554..44444.44
4..4.4555554.54
4..4455555554.4
4554455666554.4
.44.455666554.4
.4..455555554.4
.4..4455555544
.4...44444444.4
.4....44444...4
.4............4
.4............4`,
  longWind: `

....yyy
...y...y
.......y...yy
yyyyyyy...y..y
.............y
yyyyyyyyyyyyy

yyyyyyyyyy
..........y
......y...y
.......yyy`,
  strongBlood: `
......R
......R
.....RRR
.....CRR
....CRRRB
....CRRRB
...CRRRRRB
...CRR6RRB
..CRRR6RRRB
..CR66666RB
..RRRR6RRRB
..RRRR6RRBB
...RRRRRBB
....BBBB`,
  packMule: `
...uu...uu
..uwwu.uwwu
..uwwu.uwwu
..uwwwuwwwu
...wwwwwww
..wwwwwwwww
..w#wwwww#w
..wwwwwwwww
...wwwwwww
...sssssss
..sssssssss
..sUsssssUs
..sssssssss
...ssUUUss
....sssss`,
  handyman: `
..222
.24442......oo
2444442....oow
2444442...oowu
.24444...oowu
..2444..oowu
....24.oowu
.....2oowu
.....oowu.44
....oowu.4..4
...oowu.4....4
..oowu..4.....
.oowu....4..44
oowu......443
.wu.......33`,
  thrifty: `
....MMMMM
..MMqqqqqMM
.MqqqqqqqqqM
.MqqMMMMMqqM
MqqMqqqqqqqqM
MqqMqqqqqqqqM
MqqqMMMMqqqqM
MqqqqqqqMqqqM
MqqqqqqqMqqqM
MqqMMMMMqqqqM
.MqqqqqqqqqM
.uMqqqqqqqMu
..uuMMMMMuu
....uuuuu`,
  wideBeam: `
.........*..*
.......*..*..*
222..**.*..*.*
2332*.*..*.*..*
233QQ*.*..*..*.*
233Q6Q*..*..*..*
233QQ*.*..*..*.*
2332*.*..*.*..*
222..**.*..*.*
.......*..*..*
.........*..*`,
  salvager: `
55
4555
.44555
.3.44555
...3.44555
.....3.44555
.......3.44555oo
.........3.4oowu
...........3owwu
.44.........owwu
4334.......oowu
4..4.......uuu
4334.MM
.44..Mu`,
  muffler: `
.......55
......565
.....5665
....56665..R...R
555566665..RR.RR
566666665...RRR
566666665....R
566666665...RRR
555566665..RR.RR
....56665..R...R
.....5665
......565
.......55`,
  thriftyTurret: `
...r
..rCr....NNN
..rTr....NiN
.rCTTr...NiN
.rCTTr...NiN
.MMMMM...NiN
.MqMMM.NNNiNNN
.MqMMM..NiiiN
.MqMMM...NiN
.MqMMM....N
.MqMMM
.uuuuu
.MMMMM
.uuuuu`,
  calmVoice: `
..5555555555
.566666666665
56666666666665
566NN66NN66NN5
566NN66NN66NN5
56666666666665
.566666666665
..555566555
.....5665
....5665
....565
....55`,
  watchtower: `
.....BB
...BBBBBB
.BBBBBBBBBB
...wQQQQw
...wQQQQw
.owwwwwwwwwu
.o.wwwwww.wu
...w....w
...ww..ww
...w.ww.w
...w.ww.w
...ww..ww
...w....w
...w....w
..ww....ww`,
  goodScouts: `
..1111..1111
.133331133331
.133331133331
.122221122221
.1222222222221
12222222222221
12DyD2112DyD21
1DyyyD11DyyyD1
1y6yyD11y6yyD1
1yyyyD11yyyyD1
1DyyyD11DyyyD1
.1DDD1..1DDD1
..111....111`,
  fieldMedics: `
...wwwwww
..w......w
.wwwwwwwwwwu
wwwwwNNwwwwwu
wwwwwNNwwwwwu
wwwNNNNNNwwwu
wwwNNNNNNwwwu
wwwwwNNwwwwwu
wwwwwNNwwwwwu
wwwwwwwwwwwwu
.uuuuuuuuuuu`,
  strongBack: `
....ooooooo
....owwwwwu
....owwwwwu
....owwwwwu
...XuuuuuuuX
...Xx.XXX.Xx
...Xx.XxX.Xx
...XxjjjjjXx
....jjjjjjj
....jjjjjj
....JJJJJJ
....jj..jj
....jj..jj
....jj..jj
...uuu..uuu`,
  merchantFriend: `
jjjj......RRRR
jjjjj....RRRRR
jjjjXX..XXRRRR
.jjXxxXXxxXRR
..XxxxxxxxxX
...xxxXXxxx
...XxxxxxXx
....XxxxXx
.....XXXX

..MMM....MMM
.MqqqM..MqqqM
.MqqqM..MqqqM
..MMM....MMM`,
};
