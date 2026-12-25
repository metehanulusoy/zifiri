# Denge

Oyunun zorluğu botlarla ölçülür. Bot, oyunun kendi kurallarını ekransız oynar: aynı kasaba, aynı zombiler, aynı ışık, aynı mermi. Bu sayfa neyin
ölçüldüğünü, hangi sayıların neden değiştiğini ve son ölçümün sonucunu tutar.

## Hedefler ve son ölçüm

Her satır 200 oyundur, on gece üst üste.

| Bot | Zorluk | Hedef | Sonuç | |
| --- | --- | --- | --- | --- |
| Usta | Normal | yüzde 80–95 | yüzde 83 (± 5) | tutuyor |
| Ortalama | Normal | yüzde 50–70 | yüzde 63 (± 7) | tutuyor |
| Acemi | Normal | yüzde 10–25 | yüzde 22 (± 6) | tutuyor |
| Ortalama, hiç ışık yakmadan | Normal | yüzde 5 altı | yüzde 0 (± 0) | tutuyor |
| Ortalama, yalnız ateşle | Normal | yüzde 20 altı | yüzde 0 (± 0) | tutuyor |
| Ortalama, ışığı hiç söndürmeden | Normal | yüzde 53 altı | yüzde 49 (± 7) | tutuyor |
| Acemi | Kolay | yüzde 75 üstü | yüzde 94 (± 3) | tutuyor |

± işareti ölçümün payıdır: aynı ölçüm yüz kez yapılsa doksan beşinde gerçek oran bu aralıkta kalır. Hiç kazanılmayan satırda pay 0 görünür, gerçek oran yine de yüzde 1–2 olabilir. Oyunlar GitHub’ın yirmi makinesinde, 26 Aralık 2026’da oynandı. Aynı gecelerden 1.483’ü bir Mac’te de oynandı ve hepsi son basamağına kadar aynı çıktı; kim ölçerse ölçsün bu tabloyu bulur.

## Gece gece

O geceye varan oyunlardan yüzde kaçı sabahı gördü:

| Bot | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Usta, Normal | 100 | 100 | 96 | 99 | 99 | 96 | 100 | 98 | 99 | 94 |
| Ortalama, Normal | 100 | 100 | 96 | 93 | 98 | 97 | 99 | 98 | 98 | 79 |
| Acemi, Normal | 100 | 100 | 85 | 83 | 94 | 83 | 94 | 90 | 90 | 52 |
| Ortalama, hiç ışık yakmadan, Normal | 100 | 98 | 85 | 44 | 42 | 23 | 29 | 100 | 0 | – |
| Ortalama, yalnız ateşle, Normal | 100 | 97 | 87 | 91 | 66 | 47 | 49 | 48 | 18 | 0 |
| Ortalama, ışığı hiç söndürmeden, Normal | 100 | 99 | 90 | 86 | 99 | 95 | 99 | 94 | 93 | 78 |
| Acemi, Kolay | 100 | 100 | 100 | 99 | 99 | 98 | 100 | 100 | 100 | 97 |

Ortalama bot 9. geceyi yüzde 97,5, 10. geceyi yüzde 78,6 oranında geçti: final 9. geceden kolay değil.

## Telefonda

Telefonda aynı anda en çok 120 zombi olur, bilgisayarda 300. Sürü küçülmez, sığmayan zombiler yer açıldıkça gelir. Bu sınırla oynanan 200’er oyunda usta bot on geceyi yüzde 85 (± 5), ortalama bot yüzde 70 (± 6) geçti: iki hedef de tutuyor.

## Bot nasıl oynar

Üç bot vardır. Beceri nişan almayı, tepki süresini ve akşama kadar topladığını birlikte değiştirir.

| Bot | Beceri | Uyarıdan şaltere | Köşeye sıkışınca yuvarlanır | Nereye savurur | Kalabalıkta iter | Kaybedilen evi bırakır |
| --- | --- | --- | --- | --- | --- | --- |
| Acemi | 0,8 | Işığı hiç söndürmez | 10 seferin 2’sinde | Baktığı zombiye | Hayır | Hayır |
| Ortalama | 1 | 0,5–2,5 saniye | 10 seferin 5’inde | Baktığı zombiye | Hayır | Hayır |
| Usta | 1,2 | 0,5–1,2 saniye | 10 seferin 9’unda | Bir vuruşun en çok zombiye değeceği yana | Evet | Evet, boşalınca döner |

- Geceler mermi ve nefes bitince kaybedilir. Bir savuruş üç zombiye kadar değer; ustayı ortalamadan ayıran, iyi nişandan çok kalabalıkta ne yaptığıdır. Yalnız yüzde 20 iyi nişan alan ve yüzde 20 fazla eşyası olan bir bot, ortalamadan ancak dörtte bir az ölüyordu.
- Üçü de asit birikintisinin, ateşin ve patlağın çevresinden dolanır, sandalye koluna takılınca yana adım atar, sakin anda sargı sarar.
- Her geceye yapım metninin 7. bölümündeki donanım tablosuyla başlar. Duvar canı, tel, mermi, bandaj ve molotof beceriyle çarpılır.
- Geceler üst üste oynanır, ilk ölümde o oyun biter. Dokuz geceyi geçip onuncuda ölen oyun kaybedilmiş sayılır.
- Gündüzü oynamaz. Aç kalmaz, yorulmaz, yetenek seçmez, kamyonete binmez, geceyi başka evde geçirmez. Bu yüzden sonuç bütün oyunun değil, **gecelerin** zorluğunu söyler.
- Bir önceki gecenin yarasını ve kırık duvarını ertesi geceye taşımaz; gündüz toparlanmış sayılır.

## Gece bütçeleri

Sürü, bütçeyle satın alınır: her zombinin bir maliyeti vardır. Metindeki bütçeler şöyle değişti:

| Gece | Metindeki | Oyundaki |
| --- | --- | --- |
| 1 | 20 | 20 |
| 2 | 35 | 32 |
| 3, Kızıl | 150 | 54 |
| 4 | 90 | 40 |
| 5 | 150 | 70 |
| 6, Kızıl | 350 | 78 |
| 7 | 280 | 105 |
| 8 | 380 | 120 |
| 9, Kızıl | 680 | 204 |
| 10, son | 780 | 218 |

- **Aylak artık 1 değil 0,5 tutar** ve 60 değil 30 canı vardır. Aynı bütçe iki kat kalabalık bir sürü alır, toplam can değişmez.
- **Metindeki sayılar tabloda verilen donanımla geçilemiyordu.** Ortalama bot o sayılarla oynanan 48 oyunun hepsinde 3. gecede öldü.
- **En zor gece final olmalı.** Metindeki sıraya göre 9. gece (680) ile final (780) arasındaki pay, bir gün daha donanan oyuncuya yetmiyordu: ölçümde final 9. geceden kolay çıkıyordu.
- **Kızıl geceler sıçrar, sonraki gece soluklanır.** 4. gece 3. geceden küçüktür; oyuncu iki gün üst üste ezilmez.
- **3–6. geceler en son büyüdü.** İlk 200 oyunluk ölçümde ortalama bot yüzde 71 ile hedefi bir puan aştı. Önce son iki gece büyütüldü: usta 87’den 83’e indi, ortalama 71’de kaldı, geri alındı. Sonra 3–6. gecelerin bütçesi 48, 38, 67 ve 75’ten 54, 40, 70 ve 78’e çıktı: usta yine 83, ortalama 63.
- Sonsuz oyunda bütçe `220 * 1,09^(gün - 10)` ile büyür, Kızıl olmayan gecede bunun yüzde 80’i harcanır, 30.000’de durur.

## Gelir donanıma yetiyor mu

Donanım tablosundaki her şeyin malzemesi, o güne kadarki ortalama gelirle karşılaştırılır. İtfaiyenin dokuz açıklığı vardır, her biri bir duvar parçası ister; daha iyi duvar kurulunca eskisinin yüzde 70’i geri gelir.

| Geceye kadar | Odun, gereken / gelen | Metal | Parça |
| --- | --- | --- | --- |
| 1 | 54 / 50 + sandıkta 6 | 0 / 45 | 0 / 9 |
| 2 | 54 / 100 | 4 / 90 | 0 / 18 |
| 3 | 100 / 150 | 72 / 135 | 0 / 27 |
| 4 | 100 / 200 | 78 / 180 | 2 / 36 |
| 5 | 100 / 250 | 82 / 225 | 2 / 45 |
| 6 | 112 / 300 | 110 / 270 | 14 / 54 |
| 7 | 62 / 350 | 198 / 315 | 41 / 63 |
| 8 | 62 / 400 | 198 / 360 | 41 / 72 |
| 9 | 62 / 450 | 234 / 405 | 59 / 81 |
| 10 | 62 / 500 | 256 / 450 | 71 / 90 |

`tests/unit/kit.test.ts` bunu her değişiklikte yeniden hesaplar. Metindeki günlük 28 metal, onuncu geceye kadar 280 metal eder; tablodaki yapılar 256 metal ister. Geriye mermi, onarım ve silah bakımı için 24 metal kalırdı.

## Işığın bedeli

Işık bir karar olmalı: hiç yakmamak da sürekli yakmak da kaybettirmeli.

| Ortalama bot, Normal | On geceyi geçen |
| --- | --- |
| Uyarıda yakar, dalga bitince söndürür | yüzde 63 |
| Hiç söndürmez | yüzde 49 |
| Projektör yok, yalnız ateş | yüzde 0 |
| Hiç ışık yakmaz | yüzde 0 |

- Metindeki kural (üssün ısısı gecenin bütçesini en çok yüzde 10 artırır) bunu sağlamıyordu; bütün ışıkları sabaha kadar yakmak her zaman doğru cevaptı.
- Şimdi bedel yalnız **boş avluda** yanan ışıktan alınır. Uyarı gelince yakan, avlu boşalınca söndüren hiçbir şey ödemez.
- Ateş zombiyi yavaşlatmaz. Beş meşale ayağı ve beş kamp ateşi, tek bir jeneratörün yerini tutamaz.

## Zorluklar

| Zorluk | Sürünün bütçesi | Zombinin verdiği hasar | Ortalama botun on geceyi geçme oranı |
| --- | --- | --- | --- |
| Kolay | ×0,7 | ×0,7 | yüzde 96 (± 6) |
| Normal | ×1 | ×1 | yüzde 60 (± 13) |
| Zor | ×1,1 | ×1,1 | yüzde 37 (± 11) |
| Kâbus | ×1,2 | ×1,2 | yüzde 15 (± 6) |

Bu tabloda her gece ayrı ayrı 48 kez oynandı ve oranlar çarpıldı; Normal satırıyla en üstteki tablo arasındaki fark ölçümün payındandır. Kolay’da ayrıca çanta ya da inşa sayfası açıkken ve yapının yeri seçilirken zaman üçte bire yavaşlar, dolaplardan da beşte bir fazla çıkar. Zor’da yirmide bir, Kâbus’ta onda bir az çıkar. Bot gündüzü oynamadığı için bunlar tabloya girmez.

## Kendin ölç

```sh
node tools/goals.ts --runs 200        # yukarıdaki iki tablo
node tools/goals.ts --runs 200 --only 1,2 --crowd 120  # aynısı telefonun kalabalığıyla
npm run sim -- --days 10 --runs 200 --skill average --light timed
npm run sim -- --runs 32 --each       # her gece tek başına, bütçe ayarlarken
```

Geceleri, zombileri, silahları ya da ışığı değiştiren her değişiklikten sonra ilk komut yeniden çalıştırılır ve bu sayfa güncellenir.
