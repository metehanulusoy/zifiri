# Kabul listesi

Yapım metninin 13. bölümündeki her ölçüt, neyle sınandığı ve ne çıktığı. Komutlar deponun kökünden çalışır. Süre ve bellek 25 ve 26 Aralık 2026’da
10 çekirdekli bir Mac'te ölçüldü; telefon satırlarında işlemci dört kat yavaşlatıldı, bağlantı 9 Mbit/s hıza indirildi. Gerçek bir
telefonda ve gerçek oyuncularla denenmedi, o satırlar tarayıcıların telefon ölçüsündeki sonuçlarıdır.

## Faz 0. Depo ve yayın hattı

| Ölçüt | Neyle sınandı | Sonuç |
| --- | --- | --- |
| `npm ci && npm test && npm run build` hatasız biter | Temiz bir kopyada üç komut art arda; `ci.yml` her değişiklikte aynısını yapar | Geçti. 183 dosyada 1471 test yeşil, derleme hatasız |
| Yayın bağlantısı açılır | `deploy.yml` yayınladıktan sonra adres tarayıcıda açıldı | Geçti. [metehanulusoy.github.io/zifiri](https://metehanulusoy.github.io/zifiri/) açılıyor |

## Faz 1. Görüntü ve hareket

| Ölçüt | Neyle sınandı | Sonuç |
| --- | --- | --- |
| Gece görüntüsü hedefle yan yana, farklar yazıldı ve giderildi | `node tools/cover.ts` aynı sahneyi oyunun kendi motoruyla çizer | Geçti. Resim ve kalan farklar aşağıda |
| 300 zombi ve 3 projektörle ortanca kare 8 ms altında | `node tools/budget.ts desktop` | Geçti. 304 zombiyle ortanca kare 6,2 ms (çizim 5,9; yüzde 95’i 7,0 altında) |
| Kamera dönerken dikiş, titreme, koyu çizgi yok | Dönüşün ara kareleri `node tools/film.ts` ile tek tek çizildi ve büyütülerek bakıldı | Geçti. 320 ara karenin hepsinde her nokta eski ya da yeni görüntüden gelir (sapan noktalar yüzde 0,2: yürüyen zombiler, ateş), çizilmemiş nokta yok; zemini oluşturan 128 piksellik parçaların sınırı görüntünün kalanından ayırt edilmiyor |

### Hedefle farklar

![Üstte hedef resim, altta oyunun çizdiği aynı sahne](gece-karsilastirma.png)

Üstte metindeki hedef resim, altta aynı sahnenin oyunun kendi motoruyla çizilmiş hâli duruyor
(`node tools/cover.ts out.png rain night 0 960x540`).

Aynı olanlar: kameranın açısı ve eğimi, itfaiyenin yeri ve yanan tabelası, avluyu çeviren çit, duvar ve dikenli tel, iki projektörün
konisi, ortadaki ateş, karanlıkta önce gözleri görünen sürü, çamlar, çevredeki evler, karşıdaki bakkal, yağmur, göstergelerin yeri ve
renkleri. Ortalama parlaklık da yakın: hedefte 35,5, oyunda 32,6 (255 üzerinden).

| Hedefte | Oyunda | Neden böyle kaldı |
| --- | --- | --- |
| Figürler ve binalar küçük, bütün sokak ekrana sığar | Oyun daha yakından bakar: 960 yerine 480 piksel genişlik | Binaların içine girilir. Dolap, kapı ve on tür zombi bu ölçüde seçilebiliyor. Karşılaştırma resmi bu yüzden geniş çizildi |
| Zombiler tek biçimde | Kolları, giysileri ve türe göre duruşları var | Koşucu, zırhlı, tüküren ve patlak uzaktan ayırt edilsin |
| Işığın kenarı yumuşak söner | Koninin sonunda gözle seçilen bir basamak var | Bölüm 5'teki 0,5 sınırı burası; zombi bu çizginin içinde yavaşlar |
| Göstergede gün, can, nefes, kutular, mermi | Bunlara görüş dışındaki gözler, fenerin pili ve boş avluda yanan ışığın işareti eklendi | Üçü de karar verdiren bilgi, hiçbiri yalnız sese ya da renge bırakılmadı |

Karşılaştırmada görülüp giderilenler: ışık altında renklerin beyaza kaçması, ateşin zemini turuncu bir lekeye çevirmesi, birden çok ateşin
ışığının üst üste binmesi, yerde yatan ölülerin gözlerinin yanmaya devam etmesi.

## Faz 2. Dövüş ve ilk gece

| Ölçüt | Neyle sınandı | Sonuç |
| --- | --- | --- |
| Hazır kurulmuş barikat ve projektörle ilk gece baştan sona oynanır | `node tools/sim.ts --days 1 --runs 32 --skill average` ilk geceyi hazır üsle oynar | Geçti. 32 oyunun 32’si sabahı gördü |
| 100 zombi tek kapıda iç içe geçmez, takılmaz | `zombies.test.ts`: "a hundred at one door neither overlap nor get stuck"; dar sokak için `alley.test.ts` | Geçti |
| Işıktaki ve karanlıktaki hız | `zombies.test.ts`: "makes zombies slower in bright light and faster in the dark" | Geçti |

## Faz 3. Yağma, üretim, inşa

| Ölçüt | Neyle sınandı | Sonuç |
| --- | --- | --- |
| İlk 10 dakika baştan sona oynanır | `node tools/play.ts all` oyunu gerçek tuş, kol ve dokunuşla ilk adımdan ikinci sabaha götürür | Geçti. Üç cihazın üçü de ikinci sabaha vardı |
| Boş çantayla başlayan bot bir günde barikat, meşale, bandaj yapar | `craft.test.ts`: "is long enough to turn an empty bag into a barricade, a torch and a bandage" | Geçti |
| Sürü iki duvardan zayıf olanı seçer | `zombies.test.ts` ve `flow.test.ts`: "chooses the weaker of two walls" | Geçti |
| Kaydet, yenile, devam et: hiçbir şey kaybolmaz | `save.test.ts`: "brings everything back exactly, bit by bit"; tarayıcıda `smoke.spec.ts` | Geçti |

## Faz 4. Kasaba

| Ölçüt | Neyle sınandı | Sonuç |
| --- | --- | --- |
| 100 tohumda her bölgeye yol var, her binaya girilir | `town.test.ts` yüz kasaba kurar ve her odaya yürür | Geçti. Yüz kasabanın yüzünde |
| Kamyonetle baştan sona geçerken kare süresi bütçede | `node tools/drive.ts` kasabanın bir ucundan öbürüne sürer, her kareyi ölçer | Geçti. 5.333 karenin ortancası 3,5 ms, sınır 8 ms. Telefon ölçüsünde 17,0 ms, sınır 25 ms |

## Faz 5. Sürü

| Ölçüt | Neyle sınandı | Sonuç |
| --- | --- | --- |
| Dinlenme evresinde yeni grup gelmez | `day.test.ts`: "never sends a new group while it rests, peaks or fades" | Geçti |
| Her gece `?day=` ile tek başına açılır | `nights.spec.ts` on geceyi adresten açar; Chromium, WebKit ve GitHub'daki denetimde Firefox ile | Geçti. Üç tarayıcıda, on gecenin onu |
| Zombi ekranda ya da ışıkta doğmaz | `waves.test.ts`: "nobody appears on the screen or in lamplight" | Geçti |

## Faz 6. İnsanlar ve hikâye

| Ölçüt | Neyle sınandı | Sonuç |
| --- | --- | --- |
| Dört sonun her birine ulaşan senaryo testi | `endings.test.ts` tahliye, panzehir, kalmak ve yalnız şafak. Aynı yol gerçek tuşlarla da oynandı: `node tools/story.ts` (kamyonet, kurtarma, kule, numuneler, laboratuvar, dört son, son geceyi yeniden deneme, sonsuz mod) | Geçti. On bölümün onu |
| Günün Tohumu iki tarayıcıda aynı haritayı verir | `same-town.spec.ts` Chromium, WebKit ve Firefox'ta aynı yüz kasabanın özetini bekler | Geçti. Üç tarayıcıda aynı |

## Faz 7. Ses, arayüz, erişilebilirlik

| Ölçüt | Neyle sınandı | Sonuç |
| --- | --- | --- |
| Yalnız klavye ve fareyle, yalnız kolla, yalnız dokunmatikle ikinci güne kadar | `node tools/play.ts all` üç cihazı sırayla oynatır | Geçti. Üçü de ikinci sabaha vardı |
| Bütün ayarlar çalışır, yenilemede korunur | `settings.spec.ts` her ayarı değiştirir, etkisini ve yenilemeden sonraki hâlini ölçer | Geçti. Masaüstü ve telefon ölçüsünde |
| İki dilde eksik metin yok | `texts.test.ts`, `ui-texts.test.ts`, `story-texts.test.ts` | Geçti |

## Faz 8. Denge ve yayın

| Ölçüt | Neyle sınandı | Sonuç |
| --- | --- | --- |
| On geceyi üst üste geçme oranları | `node tools/goals.ts --runs 200` | Yedi hedefin yedisi tuttu. Sayılar [DENGE.md](DENGE.md) içinde |
| 10. gece 9. geceden kolay değil | Aynı koşu | Geçti. Ortalama bot 9. geceyi yüzde 97,5, 10. geceyi yüzde 78,6 oranında geçti |
| Performans tablosunun her satırı | `node tools/budget.ts desktop` ve `node tools/budget.ts phone` | Geçti. Ölçümler aşağıda |
| Yayındaki oyun masaüstünde ve telefonda denendi, konsolda hata yok | Yayın adresi Chromium ve WebKit ile, masaüstü ve telefon ölçüsünde oynandı | Geçti. Chromium ve WebKit ile, bilgisayar ve telefon ölçüsünde: menü 1,6–1,8 saniyede geldi, konsolda hata yok, kendi adresi dışında istek yok. Chromium’da internet kesilince de yeniden açıldı |

### Performans

| | Bilgisayar, sınır | Bilgisayar, ölçülen | Telefon, sınır | Telefon, ölçülen |
| --- | --- | --- | --- | --- |
| Etkin zombi | 300 | 304 | 120 | 123 |
| Kare hızı | 60 | 120 | 30 | 42 |
| Ortanca kare süresi | 8 ms | 6,2 ms (çizim 5,9; yüzde 95’i 7,0 altında) | 25 ms | 22,9 ms (çizim 20,4; yüzde 95’i 25,9 altında) |
| Açılıştan oynamaya | 3 saniye | 1,0 saniye | 6 saniye | 5,1 saniye |
| Bellek | 400 MB | 181 MB | 250 MB | 160 MB |
| JavaScript (gzip) | 500 KB | 489 KB | 500 KB | 489 KB |

Bellek, sistemin o sayfaya yazdığı bellektir; Chrome’un görev yöneticisi de bu sayıyı gösterir. `ps` komutu tarayıcının bütün sekmelerin
paylaştığı kodunu da sayar ve aynı sahnede telefon ölçüsünde 304, masaüstünde 327 MB verir; boş bir sayfada bile 71 MB gösterir. Bütün kasaba
gezilip çizim önbelleği dolunca bellek telefon ölçüsünde en çok 217, masaüstünde 240 MB oldu ve orada kaldı.
