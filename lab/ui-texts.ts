/** Stand-in names for texts that live in other people's files, used only where the real ones are missing. */
import { en } from '../src/i18n/en.ts';
import { tr } from '../src/i18n/tr.ts';

// prettier-ignore
const NAMES: Record<string, string> = {
  item: `wood:Odun:Wood|metal:Metal:Metal|parts:Parça:Parts|cloth:Kumaş:Cloth|fuel:Yakıt:Fuel|chem:Kimyasal:Chemicals
|crowbar:Levye:Crowbar|spiked:Dikenli levye:Spiked crowbar|spear:Mızrak:Spear|machete:Pala:Machete|axe:Balta:Axe
|bow:Yay:Bow|nailgun:Çivi tabancası:Nail gun|pistol:Tabanca:Pistol|shotgun:Pompalı:Shotgun|smg:Makineli tüfek:Submachine gun
|sniper:Dürbünlü tüfek:Scoped rifle|flamer:Alev silahı:Flamethrower|ammo9:Tabanca mermisi:Pistol rounds|shells:Fişek:Shells
|rifle:Tüfek mermisi:Rifle rounds|nails:Çivi:Nails|arrows:Ok:Arrows|bandage:Bandaj:Bandage|medkit:İlk yardım çantası:First aid kit
|antibiotic:Antibiyotik:Antibiotics|food:Konserve:Canned food|meal:Sıcak yemek:Hot meal|water:Su:Water|tea:Çay:Tea
|flashcell:Pil:Battery|candle:Mum:Candle|torch:Meşale:Torch|molotov:Molotof:Molotov|pipebomb:Boru bombası:Pipe bomb
|clock:Çalar saat:Alarm clock|flare:İşaret fişeği:Flare|silencer:Susturucu:Silencer|gunlight:Silah feneri:Gun light
|bigmag:Büyük şarjör:Big magazine|coat:Kalın mont:Thick coat|vest:Çelik yelek:Steel vest|bag28:Sırt çantası:Backpack
|bag36:Dağcı çantası:Mountain pack|carBattery:Akü:Car battery|tyre:Lastik:Tyre|fuse:Sigorta:Fuse|book:Yetenek kitabı:Skill book
|rod:Olta:Fishing rod|sample1:Kan numunesi:Blood sample|sample2:Su numunesi:Water sample|sample3:Doku numunesi:Tissue sample
|cure:Panzehir:Cure`,
  build: `barricade:Ahşap barikat:Wooden barricade|reinforced:Takviyeli duvar:Reinforced wall|steelWall:Çelik duvar:Steel wall
|gate:Kapı:Gate|electricFence:Elektrikli çit:Electric fence|barbed:Dikenli tel:Barbed wire|spikes:Kazık çukuru:Spike pit
|projector:Projektör:Floodlight|generator:Jeneratör:Generator|turret:Taret:Turret|rainCatcher:Yağmur toplayıcı:Rain catcher
|garden:Sebze tarhı:Vegetable bed|workbench:Tezgâh:Workbench|infirmary:Revir:Infirmary|bed:Yatak:Bed|radio:Telsiz:Radio
|campfire:Kamp ateşi:Campfire|chest:Sandık:Chest|torchStand:Ayaklı meşale:Torch stand`,
  skill: `quickHands:Eli çabuk:Quick hands|coldEye:Soğukkanlı:Cold eye|shove:Omuz at:Shove|fastMag:Şarjör ustası:Fast magazine
|lastBreath:Son nefes:Last breath|wideSwing:Geniş savur:Wide swing|softStep:Kedi adımı:Soft step|nightEyes:Gece gözü:Night eyes
|smallStomach:Azla doyar:Small stomach|longWind:Uzun soluk:Long wind|strongBlood:Sağlam bünye:Strong blood|packMule:Yük katırı:Pack mule
|handyman:Eli yatkın:Handyman|thrifty:Tutumlu:Thrifty|wideBeam:Geniş huzme:Wide beam|salvager:Hurdacı:Salvager|muffler:Susturulmuş motor:Muffler
|thriftyTurret:Çivi hesabı:Thrifty turret|calmVoice:Sakin ses:Calm voice|watchtower:Gözcü kulesi:Watchtower|goodScouts:İyi öncüler:Good scouts
|fieldMedics:Sargı bilir:Field medics|strongBack:Sağlam bel:Strong back|merchantFriend:Tüccar dostu:Merchant's friend`,
  region: `station:İtfaiye:Fire station|market:Çarşı:Market street|houses:Evler:Houses|school:Okul:School|forest:Orman:Forest
|industry:Sanayi:Workshops|teaFactory:Çay fabrikası:Tea factory|hospital:Hastane:Hospital|checkpoint:Kontrol noktası:Checkpoint
|tower:Radyo kulesi:Radio tower|lab:Laboratuvar:Laboratory`,
  role: `cook:Aşçı:Cook|farmer:Çiftçi:Farmer|mechanic:Tamirci:Mechanic|doctor:Doktor:Doctor|marksman:Nişancı:Marksman|radio:Telsizci:Radio operator|stranger:Yabancı:Stranger`,
  job: `guard:Nöbet:Guard|repair:Onarım:Repair|craft:Üretim:Craft|scavenge:Yağma:Scavenge|rest:Dinlenme:Rest`,
};

/** The lab may be opened before everybody has delivered; nothing that exists is overwritten. */
export function fillTexts(): void {
  const [a, b] = [tr, en] as unknown as Record<string, string>[];
  for (const [area, list] of Object.entries(NAMES))
    for (const row of list.split('|')) {
      const [id, turkish, english] = row.trim().split(':');
      a[`${area}.${id}`] ??= turkish;
      b[`${area}.${id}`] ??= english;
    }
}
