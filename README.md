# ZİFİRİ: Son Şalter

[English](README.en.md)

<a href="https://metehanulusoy.github.io/zifiri/">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/oyun.png" />
    <img src="docs/oyun.gif" width="800" alt="Yağmurlu bir gece: projektörler yanar, sürü çite dayanır, molotof patlar, avlu yeniden kararır" />
  </picture>
</a>

Elektriği kesilmiş bir dağ kasabasında gündüz yağmalar, gece ışığını koruyarak sabaha çıkarsın.

### [Hemen oyna](https://metehanulusoy.github.io/zifiri/)

Tarayıcıda açılır, bilgisayarda da telefonda da oynanır. Kurulum, hesap ve reklam yok.

## Oyun

Zifiri, göz gözü görmeyen karanlık demek. Karasis'te şalter indiğinden beri bütün geceler öyle.

Elinde bir levye, başını sokacak bir itfaiye var. Bir gün 12 dakika sürer. Gündüz dükkânları, evleri, okulu ararsın. Akşam dönüp barikatları onarır, ışıkları ve tuzakları kurarsın. Gece sürü gelir.

Asıl mesele ışık. Zombiler ışıkta yavaşlar ve daha çok yara alır, karanlıkta hızlanır. Ama yanan her lamba ve çıkardığın her gürültü uzaktakileri de çağırır. Her gece aynı soru: Ne kadar ışık yakayım?

## Neler var

- **On gün, dört son.** Her üçüncü gece gökyüzü kızarır ve sürü kalabalıklaşır. Onuncu gece Çoban gelir.
- **Başka oyunlar.** Bitişi olmayan mod, her gün herkese aynı kasabayı veren Günün Tohumu, kurallarını kendin koyduğun Özel oyun. Dört zorluk, isteyene tek can.
- **Her oyunda başka bir kasaba.** On bir bölge, içine girip arayabildiğin binalar, sis, yağmur, kar ve fırtına. Kasaba kodunu verdiğin arkadaşın aynı sokaklarda oynar.
- **On tür zombi.** Koşucudan kaçılmaz, Çığırtkan bütün sokağı çağırır, Patlağın dibinde durulmaz, Çoban kükreyince sigortan atar.
- **Bir üs.** Barikat, çelik duvar, elektrikli çit, kazık çukuru, taret, projektör. Jeneratörün gücü hepsine yetmezse önce neyin söneceğine sen karar verirsin.
- **İnsanlar.** Kasabada altı kişi hâlâ hayatta. Bulup getirirsen nöbet tutar, onarır, üretir, yağmaya çıkar. Morali dibe vuran bir sabah çekip gider.
- **Kamyonet ve bisiklet.** Kamyonete akü, lastik ve yakıt gerek. Hızlıdır, gürültülüdür.
- **24 yetenek, 24 başarım** ve kasabaya dağılmış 20 not.

Oyun her şafakta ve sen sekmeyi kapatırken kendini kaydeder, kaldığın yerden sürer. Üç kayıt yeri var, kaydını dosyaya alıp başka bir cihaza da taşıyabilirsin. Bir kez açtıktan sonra internet istemez, telefonda ana ekrana eklenebilir.

Kan, parlama ve ekran sarsıntısı ayarlardan kapanır. Ses altyazıları, büyük yazı, düz yazı tipi, solak düzen, nişan yardımı, yavaşlatılmış oyun ve değiştirilebilir tuşlar da orada.

Çerez ve izleme yok. Oyun kendi adresinden başka hiçbir yere istek atmaz, kayıtların yalnız senin cihazında durur.

## Kontroller

| | Klavye ve fare | Oyun kolu |
| --- | --- | --- |
| Yürü, nişan al | W A S D ya da oklar, fare | Sol çubuk, sağ çubuk |
| Vur, ateş et, elindekini kullan | Sol tık | RT |
| İt ya da fırlat | Sağ tık | LT |
| Koş, eğil, yuvarlan | Shift, C, boşluk | L3, B, A |
| Ara, topla, kapı aç | E | X |
| El feneri | F | Yön tuşu yukarı |
| Şarjör değiştir | R | Y |
| Yaranı sar | G | R3 |
| Elindekini değiştir | 1 ile 6, tekerlek | Yön tuşları sol, sağ |
| Kamerayı çevir | Z, X | LB, RB |
| Çanta, inşa, harita, defter | Tab, B, M, J | View, sonra LB ve RB |
| Bütün projektörleri aç, kapat | Q | Yön tuşu aşağı |
| Sigorta panosu | V | Çantadan sonra LB ve RB |
| Korna | H | Y, direksiyondayken |
| Duraklat | Esc | Menu |

Telefonda sol başparmak yürütür, sağ başparmak nişan alır. Çubuğu halkanın dışına itince koşar ve ateş edersin, iki parmağını çevirince kamera döner. Sigorta düğmesine dokununca bütün projektörler yanar ya da söner, basılı tutunca pano açılır. Kalan işlerin düğmesi ekrandadır.

## Bilgisayarında çalıştır

[Node](https://nodejs.org) 22.18 ya da yenisi gerekir.

```sh
git clone https://github.com/metehanulusoy/zifiri.git
cd zifiri
npm ci
npm run dev
```

| Komut | Ne yapar |
| --- | --- |
| `npm run dev` | Oyunu geliştirme sunucusunda açar |
| `npm run build` | Yayınlanacak oyunu `dist/` klasörüne yazar |
| `npm run preview` | `dist/` klasörünü yerelde açar |
| `npm test` | Kuralları tarayıcısız sınar |
| `npm run e2e` | Oyunu derler, masaüstü ve telefon ekranında, Chromium ve WebKit ile oynar (GitHub’da Firefox ile de) |
| `npm run sim -- --days 10 --runs 200` | On geceyi botlara defalarca oynatır, denge için |
| `npm run lint` | Kod ve biçim denetimi |

`http://localhost:5173/?seed=1234&day=5&hour=22&debug=1` doğrudan o kasabanın beşinci gecesini açar ve ölçümleri gösterir.

## Klasörler

```
src/data      bütün denge sayıları: silahlar, zombiler, geceler, tarifler
src/core      rastgelelik, kayıt, her tarayıcıda aynı sonucu veren hesaplar
src/world     kasabayı kuran kod
src/sim       oyunun kuralları, ekransız da çalışır
src/render    piksel piksel çizim ve ışık
src/audio     koddan üretilen ses ve müzik
src/input     klavye, fare, oyun kolu, dokunmatik
src/ui        menüler
src/app       parçaları birleştirir, kaydeder, günceller
src/i18n      Türkçe ve İngilizce metinler
tests         birim testleri ve tarayıcı testi
tools         bot, ikon, yazı tipi ve ölçüm araçları
lab           sesi, menüleri ve kontrolleri tek başına deneme sayfaları
docs          mimari, alınan kararlar, denge ölçümü, kabul listesi
```

Motor, kütüphane, hazır görsel ya da ses yok. Gördüğün ve duyduğun her şey, yazı tipi de içinde, bu depodaki koddan çıkar. Nasıl kurulduğu [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) içinde.

## Katkı

Hata ve öneri için [form var](https://github.com/metehanulusoy/zifiri/issues/new/choose). Kod yazacaksan önce [CONTRIBUTING.md](CONTRIBUTING.md) dosyasına bak. Sürümlerde ne değiştiği [CHANGELOG.md](CHANGELOG.md) içinde.

## Kurgu ve yaş

ZİFİRİ: Son Şalter bir kurgudur. Karasis kasabası, kişiler ve kurumlar uydurmadır; gerçek kişi, yer ve kurumlarla benzerlik rastlantıdır.

13 yaş ve üstü için önerilir: korku, stilize şiddet, az kan ve yanıp sönen ışık içerir. Bu, geliştiricinin kendi beyanıdır, resmî derecelendirme değildir.

## Lisans

[MIT](LICENSE), © 2026 Metehan Ulusoy. Çizimler, sesler ve metinler de aynı lisanstadır.
