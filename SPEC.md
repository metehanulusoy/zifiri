# ZİFİRİ

**Piksel zombi hayatta kalma oyunu**

Yapım promptu, sürüm 2

Elektriği kesilmiş bir dağ kasabasında gündüz yağmalar, gece ışığını koruyarak sabaha çıkarsın. Işık seni korur ama yerini belli eder.

23 Aralık 2026

## Bu sürümde ne değişti

### İşaretler nasıl okunur

- `◆` ile başlayan satır, hücre ya da cümle ilk metinde yoktu ya da değişti. 1. bölümden başlayarak işaretsiz her şey yazarın ilk metnidir.
- Tabloda ilk hücresi işaretli satır ve başlığı işaretli sütun bütünüyle yenidir. O hücrede “ilk metin” ayracı varsa yalnız yanındaki ad ya da sayı değişmiştir.
- Değişen kuralın ya da sayının eskisi bir kez ayraç içinde durur: `◆ 2 metal (ilk metin: 4)`.
- Sayılarda `src/data/` geçerlidir. Gece bütçeleri, donanım ve zorluk çarpanları yalnız 7. bölümdeki tablolarda yazar.
- Kararlar `docs/KARARLAR.md` dosyasında birer satırla durur. Yazarın vermesi gerekenler son bölümdedir.

### Değişikliklerin tablosu

| Konu | İlk metin | Bu sürüm | Neden |
| --- | --- | --- | --- |
| **IŞIK VE GECE** | | | |
| Işığın bedeli | Üssün ısısı bütçeyi en çok yüzde 10 artırır | Parıltı: boş avluda yanan ışık sonraki dalgayı saniye saniye büyütür, en çok ×1,5 | Bütün ışıkları yakmak her zaman doğru cevaptı |
| Üste yanan ışığın ısısı | Isıya yazılır | Yalnız parıltıya yazılır | Aynı lambanın bedeli iki kez alınmasın |
| Işık seviyesi | Formülü yoktu | Tepe ve uzaklıkla hesaplanır, kaynaklar toplanır | 0,5 sınırı ölçülebilir ve gözle seçilir olsun |
| Ateşin ışığı | Elektrikten ayrılmıyordu | Tepesi daha düşük | Sürüyü asıl elektrik yavaşlatsın |
| Projektörün yanması | Süresi yoktu | 1,2 saniyede parlar, 0,3 saniyede söner | Sürü kapıya dayanınca yakan geç kalsın |
| Projektör şalteri | Yoktu | Q hepsini birden açar ya da kapatır, V panoyu açar; Kolay’da kendiliğinden iner kalkar | Işığı zamanında yakmak tek dokunuş olsun |
| Nöbetçi ve taret | Karanlıkta da görür | Karanlıkta taret susar, nöbetçi 60 piksel görür | Işıksız savunma en kolay yol olmasın |
| Uyuyan zombi | Sesle uyanır | 1,5 saniye tutulan fenerle de uyanır | Işığın gündüz de bedeli olsun |
| Kısık fener | Yoktu | Basılı tutunca 85 piksele iner, kimseyi uyandırmaz | Uyuyanların arasından geçilebilsin |
| Duvarın kestiği ışık | El feneri, projektör, far | Bütün ışıklar | Kural her ışıkta aynı olsun |
| Isının soğuması | Saniyede 0,25 | Saniyede içindekinin 200’de 1’i | Mum, fener, meşale ve jeneratör hiç ısı bırakmıyordu |
| Isıya yazılan sesler | Kaynak başına saniyede 3 | Hücre başına saniyede 3, çalar saat ve korna 1 | Tek bir dövüş hücreyi bir anda doldurmasın |
| Isı 100 olunca | 40’a düşer, 8 ile 14 zombi gelir | 0’a iner, 150 saniye ısı toplamaz, 4 ile 14 zombi gelir; 8 saniye önce çığlık duyulur | Çağrılan grubu vurmak yeni grup çağırıyordu |
| Gürültülü yan | Yoktu | Gündüz gürültülü bırakılan yan ilk iki dalgayı çeker | Gündüzün gürültüsü geceye iz bıraksın |
| Jeneratörün yakıtı | Gecede 3 | 10 güçte 3, boşta 0,9 | Işığı söndürmek yakıt kazandırsın |
| İlk dakika | Kapının ardında bir Aylak, ses dersi | Garajın karanlık ucunda bir Aylak, ışık dersi | Ana kural ilk dakikada öğrenilsin |
| Uyumanın koşulu | “Üs güvendeyse” | Güvende olmanın ve uyanmanın koşulları yazılı | Oyuncu uykuda haksız yere ölmesin |
| Uykunun dolması | 1 dakikada 40 | Oyun saniyesi başına 0,67 | Dakikanın hangi saate göre olduğu belli değildi |
| Son dalgadan sonra | Yoktu | Oyuncu yatıp sabahı öne alır; son 30 saniyede gök ağarır | Boş bekleme olmasın |
| Şafakta kalan sürü | Yoktu | Dağılır, en yakın bölgenin uyuyanlarına katılır | Sürünün nereye gittiği belli olsun |
| Gece üste olmayan oyuncu | Yoktu | Sürü yine üsse gelir, yüzde 30’u oyuncunun izini sürer | Geceyi uzakta geçirmek kaçış olmasın |
| Gece ölmek | Oyuncu şafakta uyanır | Kalan sürü ayrıca en zayıf duvarlara hasar olarak işlenir | Ölüp geceyi atlamak bedava olmasın |
| Dalganın gelişi | 460 ile 630 pikselde doğar | Ayrıca ışığın dışında toplanır, birlikte yürür | Sürü tek tek erimesin |
| Alacakaranlıkta uyuyanlar | Yoktu | Birer birer kalkar | Geç dönen, yolda sürüyle karşılaşsın |
| Çoban | Sürüyü hızlandırır | Canı dörtte üçe, yarıya ve dörtte bire inince sigortayı attırır | Son dövüşte ışık da tehlikeye girsin |
| Penceresiz oda | Yoktu | Dolabı boş çıkmaz, bir eşya fazla verir | Karanlığa girmenin karşılığı olsun |
| **DENGE SAYILARI** | | | |
| Gece bütçeleri | 20 ile 780 arası | Bölüm 7’deki tablo | İlk sayılarla en zor gece final değil 9. geceydi |
| Sonsuz mod | Her gece yüzde 9 artar | Sıradan gece kızıl gecenin yüzde 80’idir, bütçe 30.000’de durur | Sahne o noktadan çok önce doludur |
| Zorluk | Bütçeyi çarpar | Alınan hasarı, ganimeti ve inşa sırasındaki zamanı da değiştirir | Zorluk yalnız geceden ibaret kalmasın |
| Aylak | 60 can, maliyet 1, ağırlık 50 | 30 can, maliyet 0,5, ağırlık 100 | Toplam can aynı, kalabalık iki katı |
| Tükürükçünün asidi | Yerde 4 saniye kalır | Ayrıca en az 1 saniye havadadır, yeri halkayla belli olur, en çok iki tanedir | Oyuncunun kaçacak vakti olsun |
| Dev | Ağırlığına göre seçilir | Yalnız son dalgalarda, dalgada en çok bir tane | İlk Dev bir olay olsun, yığın olmasın |
| Gecenin yeni türü | Ağırlığına göre seçilir | O gecenin son dalgasında kesin vardır | Yeni tehdit şansa kalmasın |
| Günlük gelir | Odun 60, metal 28, kimyasal 3 | Odun 50, metal 45, kimyasal 5 | İlk gelir 7. bölümdeki donanıma yetmiyordu |
| Yuvadaki yığın | Malzeme 20 | Malzeme 10, yakıt ve kimyasal 5 | 20’lik yığınla bir günün geliri çantayı doldurmuyordu |
| Tabanca mermisi tarifi | 10 mermi | 16 mermi | Aynı malzemeden çıkan 4 fişekle eşit hasar versin |
| Çivi ve dikenli tel | 40 çivi 2, tel 4 metal | 40 çivi 1, tel 2 metal | Metal geliri savunmaya yetsin |
| Balta | 45 hasar | 48 hasar | Koşucuyu tek vuruşta indirsin |
| Isırık enfeksiyonu | 12 artar; 25 üstünde dakikada 3 | 8 artar; 25 üstünde dakikada 1, altında 0,5 azalır | Ortalama oyuncu 3. günde dönüşüyordu |
| Kanama | Bandajla durur | 30 saniyede kendiliğinden de durur | Bandajsız oyuncu çaresiz kalmasın |
| Yakın dövüşün yorgunluğu | 8 ile 14 | 8 ile 12 | İlk metnin silah tablosunda en yüksek değer 12’dir |
| Zombi puanı | Kime yazılacağı belirsizdi | Kimin öldürdüğüne bakmaz | Tuzakla ve taretle savunan da seviye atlasın |
| İlk günün dersleri ve hikâye adımı | Puanı yoktu | 10 ve 80 puan | İlk dövüşün ortasında yetenek kartı açılmasın |
| Helikopterin sesi | Bütün bölgelerin zombisini toplar | En çok 45 zombiyi yola çıkarır | Sahnedeki zombi sınırı aşılmasın |
| **ARAYÜZ VE ERİŞİLEBİLİRLİK** | | | |
| Eğilme | Ctrl veya C | C | Ctrl ile ileri yürümek tarayıcı sekmesini kapatır |
| Eksik tuşlar | Şalter, pano, bandaj, korna, itme, duraklatma yoktu | Klavyede, kolda ve dokunmatikte karşılıkları yazılı | Metinde adı geçen işlerin tuşu yoktu |
| Klavye düzeni | Yoktu | Tuşlar konumlarına göre okunur | Türkçe Q ve F klavyede eller aynı yerde dursun |
| Oyun kolunda çanta | Menü düğmesi | Görünüm düğmesi | Menü düğmesi oyunu duraklatır |
| Dokunmatik kamera ve vuruş | İki parmakla çevirme, çubukla vurma | Ayrıca kamera düğmesi ve kısa dokunuşla tek vuruş | Çubukları tutan ellerde boş parmak kalmaz |
| Dikey telefon | İç yükseklik 480 | İç genişlik 292, altta kumanda şeridi | 480 yükseklikte genişlik yaklaşık 220 piksele düşer |
| Siluet | Yüzde 30 görünür | Çerçeve ve iki pikselden biri, yüzde 38 | Piksel görünüşü bozulmadan seçilsin |
| Renkle verilen bilgi | Kırmızı gün, kırmızı hücre, yeşil ve kırmızı önizleme | Ay simgesi, tarama ve alev, düz ya da kesik çizgi eklendi | Hiçbir bilgi yalnız renkle verilmesin |
| Gece aydınlığı | Yoktu | Dört kademe, yalnız görüntüyü değiştirir | Telefon çoğu zaman aydınlık yerde kullanılır |
| Altyazı | Sese eşlik eder | Üç kademesi var, tehlikeyi anlatanlar açık başlar; en çok iki satırdır | Sesi kapalı oynayan da uyarılsın |
| Kenar işaretleri | Yoktu | Göz, yay, ev ve yıldız simgeleri | Ekran dışından gelen tehlike önce görünsün |
| İhtiyaç simgeleri | “Değer kötüleşince” | 40, 20 ve 0’da | Eşik belli olsun |
| Zamanı durdurmayan ekranlar | Yalnız inşa | Çanta, harita, defter, telsiz, takas ve sigorta panosu da | Çantaya bakmanın riski olsun |
| İlk ziyaret | Yoktu | “Oyna” hemen başlatır | İlk zombiye bir dakikada varılsın |
| Ses sınırları | Yoktu | 48, telefonda 24 ses; duvar arkası yarı düzeyde; kovalayan zombi 6 saniyeden uzun susmaz | Tehlike önce duyulsun, kalabalıkta kaybolmasın |
| Görüntünün kayması | Yoktu | Nişan yönüne en çok 48, dokunmatikte 26 piksel | Ateş edilen yer görünsün |
| Ek ayarlar | Yoktu | Düz yazı tipi, gürültü halkası, görüntü kalitesi, düğme büyüklüğü | Ekrana ve göze göre ayarlansın |
| **TEKNİK VE KAYIT** | | | |
| Askı kaydı | Yoktu | 10 saniyede bir ve sekme gizlenirken yazılır | Kapanan sekme oyunu götürmesin |
| Kapanırken kayıt | IndexedDB | Bir kopya `localStorage` içine de yazılır | Safari kapanırken IndexedDB’ye yazmayı kaybediyor |
| Kaydın sağlamlığı | Son iki yedek | Ayrıca denetim toplamı ve son gecenin başında kayıt | Bozuk kayıt fark edilmeden açılmasın |
| Işık katmanı | Ayrı tuval, `lighter` ve `multiply` | Yazılımla, piksel başına, titretmeyle | Geçişler pikselli kalır, duvar kendi önündeki ışığı alır |
| Nesnelerin örtüşmesi | Ekrandaki y değerine göre sıralama | Piksel başına yükseklik | Sıralama hatası olmaz |
| Modelin pişirilmesi | Dilimler üst üste çizilir | Her piksele ilk dolu voksel yazılır | Arada boşluk kalmaz |
| Bina parçası | 16 açı, duvar 30 voksel | 8 açı, duvar 24 ile 42 voksel | Kamera 45 derecelik adımlarla durur, yükseklik bina türüne göredir |
| Kamera dönüşü | 250 milisaniyelik geçiş | Aynı sürede titretmeli karışım | Ara açıları pişirmek gerekmez |
| Tuval | Bir tuval | Dünya, oyuncu ve göstergeler için üç tuval | Oyuncu titremeden aksın, göstergeler okunsun |
| Zemindeki izler | Zemin parçasına işlenir | Dünya koordinatıyla saklanır, dönünce yeniden işlenir | Kamera dönünce yerinde kalsın |
| Yasak işlevler | `Math.random` | `Date`, `Math.sin`, `Math.pow` ve benzerleri de | Günün Tohumu her tarayıcıda aynı kasabayı versin |
| Uzak bölgeler | Yoktu | 900 pikselden uzakta yalnız sayı | Etkin zombi sınırı oyuncunun çevresine kalsın |
| Kalite ayarı | Zombi sayısına en son dokunur | Zombi sayısına ve kurallara dokunmaz | Yavaş cihazda kural değişmesin |
| Klasörler | Girdi, olay hattı `core/`, hava `world/` içinde | `input/` ve `app/` eklendi; olay hattı ve hava `sim/` içinde | Metin ile depo aynı olsun |
| Bot | Donanımla geceyi oynar | Işık alışkanlığı da seçilir, Faz 8’e üç hedef eklendi | Işık kararının sonucu değiştirdiği sınansın |
| Denetimler | Kod, tip, test, derleme, duman | Ayrıca WebKit, Firefox, boyut, internetsiz açılış, güvenlik kuralı | Sınırları makine denetlesin |
| **HUKUK VE AD** | | | |
| Alt başlık | Yoktu | Son Şalter | “Zifir” adında birkaç küçük oyun var |
| İlk yardım işareti | Yoktu | Yeşil üstünde beyaz artı | Kırmızı haç uluslararası sözleşme ve 7598 sayılı Kanun ile korunur |
| Simge ve kurumlar | Yoktu | Bayrak, devlet büyüğü, kurum, marka ve dinî metin yok | Kasaba kurgudur |
| İçerik sınırı | 13 yaş ve üstü | Oyunda nelerin hiç olmadığı yazılı, yaş satırı yapımcının kendi sözü | Yaş sınırı ölçülebilir olsun |
| Zırhlının görünüşü | Yoktu | Hurda demirden zırh, kaynakçı maskesi | Resmî üniforma olmasın |
| Bölge adı | Askerî kontrol noktası | Kontrol noktası | Üniforma ve asker olmasın |
| Yolda bulunan yaralı | Yaralı yabancı | Yaralı yolcu | Yabancı, önce başka ülkenin yurttaşı demektir |
| Satıcı | Tüccar | Çerçi | Köy köy gezen satıcının adı budur |
| Çay ekili yer | Çay bahçesi | Çaylık | Çay bahçesi, çay içilen yerdir |
| Yetenek dalları | Savaş, Mühendis, Lider | Dövüş, Yapı, Birlik | Dalın adı ne işe yaradığını söylesin |
| Adlar ve hastalık | Yoktu | Fıkralara geçmiş adlar, şive ve gerçek afet sahnesi kullanılmaz | Yöre ve acı gülünç duruma düşmesin |
| **EKLENENLER** | | | |
| Üssün tanımı ve taşınması | “Üs her binaya kurulabilir” | Yatağın çevresindeki 384 piksel, günde bir kez taşınır | Sürünün hedefi ve parıltı bir yere bağlansın |
| Ölümün kuralları | Yatakta uyanma | Uyanış canı, yitirilen saat, en çok üç eski beden, yatağın yokluğu | Ölünce ne olacağı belli olsun |
| Kesin bulunanlar | Tabanca en geç 2., pompalı en geç 4. gün | On yerin kesin eşyası | Önemli eşya şansa kalmasın |
| Tarifler | Yoktu | Mızrak, yay, çalar saat, sigorta, silah feneri, büyük şarjör, tüfek mermisi, olta, sıcak yemek, kamyonet parçaları | Adı geçen eşyanın kaynağı olsun |
| Yapılar | Yoktu | Depo sandığı, kamp ateşi, meşale ayağı, sokak lambası hattı, gereken tezgâh sütunu | Adı geçen yapının bedeli olsun |
| Silah menzilleri ve dolum süreleri | Yalnız tabancanın dolumu | Hepsi yazılı | Denge sayısı eksik kalmasın |
| Donanım tablosu | Altı gece, altı sütun | On gece, on bir sütun | Bot her geceye kendi donanımıyla girsin |
| Şafak panosu | Yoktu | Her sabah üç iş ve kesin ödül | Günün işi seçilebilsin |
| Bölgelerin dolması | Yoktu | Her şafakta eksiğin yüzde 60’ı | Temizlenen yer boş kalmasın |
| Doğa | Odun, av, balık, temiz su | Ağaç kesme, su kaynakları, olta, av, bahçe | Orman bölgesinin kuralları yoktu |
| Yöreye özgü yapılar | Yoktu | Su santrali, değirmen, kayıkhane, serender, çaylık | Hikâyenin geçtiği yer haritada dursun |
| Hava ve ıslaklık | Etkiler | Kar, fırtına ve ıslanma sayıları, ilk akşam yağmur | Üşümenin eşiği belli olsun |
| Kamyonet | Hız, yakıt, can | Onarım, depo, el freni, farlar, neyi kırdığı | Direksiyonda ne olacağı belli olsun |
| Kişiler | Meslekleri | Altı kişinin adı ve yaşı, 14 yolcu, dinlenme görevi, sıradan nöbetçi | İlk metin herkese bir ad istiyordu |
| Moral ve saklanan ısırık | Genel kural | Korku, istek, inilti, karantina süresi ve olasılığı | Oyuncu bilerek seçsin |
| Olaylar | Ne oldukları | Günleri, uyarıları, sınırları | Hiçbir olay uyarısız gelmesin |
| Hikâye | Şalteri indiren nöbetçi | Göl kıyısındaki su santrali, tarihler, Çoban’ın hikâyesi | Güz yağmurundan kara geçiş açıklansın |
| Kaybolan numune | Yoktu | Ertesi sabah yerine döner | Panzehirin yolu kapanmasın |
| Modlar | Kısa kurallar | Günün Tohumu, Tek Can ve Özel’in sınırları | Boşta kalan durumlar kapansın |

## İçindekiler

1. [Rol, görev ve çalışma kuralları](#1-rol-görev-ve-çalışma-kuralları)
2. [Oyunun özü ve temel döngü](#2-oyunun-özü-ve-temel-döngü)
3. [Görsel stil](#3-görsel-stil)
4. [Oyuncu, kontroller, ihtiyaçlar](#4-oyuncu-kontroller-ihtiyaçlar)
5. [Işık ve gürültü](#5-işık-ve-gürültü)
6. [Dünya, ganimet, hava, araç](#6-dünya-ganimet-hava-araç)
7. [Zombiler ve sürü yönetmeni](#7-zombiler-ve-sürü-yönetmeni)
8. [Silahlar, üretim, üs kurma](#8-silahlar-üretim-üs-kurma)
9. [Hayatta kalanlar, ilerleme, hikâye, modlar](#9-hayatta-kalanlar-ilerleme-hikâye-modlar)
10. [Arayüz, ses, erişilebilirlik](#10-arayüz-ses-erişilebilirlik)
11. [Teknik mimari, performans, kayıt, test](#11-teknik-mimari-performans-kayıt-test)
12. [GitHub deposu ve yayın](#12-github-deposu-ve-yayın)
13. [Fazlar, kabul ölçütleri, ilk adım](#13-fazlar-kabul-ölçütleri-ilk-adım)

Sonda: [Yazarın kararını bekleyenler](#yazarın-kararını-bekleyenler)

İlk metnin yedi görseli PDF’tedir; metinde yerleri *Görsel* satırlarıyla gösterilir.

## 1. Rol, görev ve çalışma kuralları

Sen deneyimli bir oyun geliştiricisisin: oyun tasarımı, TypeScript, Canvas 2D ve piksel sanatında ustasın. Görevin, tarayıcıda oynanan, tek kişilik, piksel tarzında bir zombi hayatta kalma oyununu sıfırdan yapmak ve GitHub’da yayınlanmaya hazır hâle getirmek.

İş bittiğinde şunlar ortada olmalı:

- GitHub Pages bağlantısından açılıp hemen oynanan, kurulum ve hesap istemeyen oyun
- `npm ci`, `npm run dev` ve `npm test` komutlarıyla sorunsuz çalışan temiz bir depo
- Türkçe ve İngilizce README, MIT lisansı, ekran görüntüleri ve v1.0.0 sürümü

İddialı ol. Bu metin alt sınırı çizer: boş ekranları, hata durumlarını, küçük animasyonları ve sesleri de tamamla.

### Çalışma kuralları

1. Bu metin depoda `SPEC.md` adıyla yoksa kaydet. Kod yazmadan önce tamamını oku ve Faz 0 için kısa bir plan çıkar.
2. Fazları sırayla yap (bölüm 13). Her fazın sonunda oyun açılsın ve oynansın. Kabul ölçütleri geçmeden sonraki faza geçme.
3. “Bitti” derken kanıt göster: çalıştırdığın komut, çıktısı ve oyundan bir ekran görüntüsü.
4. Denge sayılarının hepsi `src/data/` altında dursun. Kodun içine sabit sayı gömme.
5. Burada yazmayan bir karar gerekirse basit ve oyuncuya adil olan yolu seç, `docs/KARARLAR.md` dosyasına bir satır ekle ve devam et. Yalnızca geri alınamayan işlerde bana sor: yayınlama, silme, ücretli hizmet.
6. Yarım iş bırakma. `TODO`, çalışmayan düğme, “yakında” yazısı ve sahte içerik yasak. Yetişmeyen özelliği oyunda hiç gösterme, `docs/KARARLAR.md` dosyasına yaz.
7. Kod, çizim, ses ve metin özgün olsun. Başka bir oyunun kodunu, adını, karakterini, müziğini ya da görselini kullanma.
8. Her fazı ayrı dalda geliştir. Commit’ler küçük olsun ve Conventional Commits biçimini izlesin: `feat: projektör ışığı`.
9. Kök dizine 60 satırı geçmeyen bir `CLAUDE.md` koy: komutlar, klasör düzeni, bilinen tuzaklar.

## 2. Oyunun özü ve temel döngü

**Çalışma adı:** ZİFİRİ. Ad tek yerden değişsin: `src/data/game.ts`.

◆ **Alt başlık:** Son Şalter, İngilizcesi The Last Switch. Depo, adres ve kayıt adlarında `zifiri` geçer. Bu ad elle yazılır, büyük harften çevrilmez.

**Tek cümle:** Elektriği kesilmiş bir dağ kasabasında gündüz yağmalar, gece ışığını koruyarak sabaha çıkarsın.

**Ayırt edici kural:** Işık seni korur ama yerini belli eder. Zombiler ışıkta yavaşlar ve daha çok hasar alır, karanlıkta hızlanır. Yaktığın ışık ve çıkardığın gürültü ise uzaktaki sürüyü çeker. Oyuncu her gece aynı kararı verir: Ne kadar ışık yakayım?

**Yer:** Karasis, Karadeniz’e yakın kurgusal bir dağ kasabası. Sis, yağmur, çam ormanı, ◆ çaylıklar (ilk metin: çay bahçeleri), dar sokaklar. Tabelalar ve eşyalar Türkiye’den: bakkal, fırın, çay ocağı, hırdavatçı, minibüs, itfaiye.

◆ Oyunda bayrak, devlet büyüğü, kurum ve marka adı, dinî metin yoktur. Tabelalarda İTFAİYE, HASTANE, OKUL gibi düz sözcükler vardır.

**Kime:** Masaüstü ve telefon tarayıcısı, 13 yaş ve üstü. Kan efektleri ayarlardan kapanır.

◆ Kan azdır, parçalanma çizilmez. Çocuk ve üniformalı zombi, insan düşman, intihar, işkence, küfür, alkol, uyuşturucu ve kumar yoktur. Köpek ölmez.

### Tasarım ilkeleri

1. Her kararın bedeli olsun. Işık yakıt ister, silah ses çıkarır, çanta yer kaplar.
2. Ölüm oyuncuya adil gelsin. Tehlike önce duyulsun, sonra görülsün, en son vursun.
3. Oyuncu “Oyna” düğmesinden bir dakika sonra ilk zombisiyle karşılaşsın.
4. Kasaba hikâyesini eşyalarla anlatsın: kurulu bir sofra, yarım kalmış bir not, içeriden kilitli bir oda.

### Bir gün

Bir oyun günü 12 dakikadır. Hikâye modu 10 gün, yani yaklaşık 2 saat sürer. Ekrandaki saatte şafak 06:00, gündüz 07:00, alacakaranlık 18:00, gece 20:00 ile başlar.

◆ Saat her bölümün içinde eşit hızla ilerler; gece 20:00’de başlar, 06:00’da biter.

| Bölüm | Süre | Oyuncu ne yapar |
| --- | --- | --- |
| Şafak | 30 saniye | Hasarı görür, onarır, günün işini seçer |
| Gündüz | 6 dakika | Keşif, yağma, görev, insan kurtarma |
| Alacakaranlık | 1 dakika | Üsse döner, ışıkları ve tuzakları hazırlar |
| Gece | 4,5 dakika | Üssü savunur, ışığı ve yakıtı yönetir |

Üs güvendeyse oyuncu yatakta uyuyabilir. Uyurken zaman 4 kat hızlanır, saldırı başlarsa oyuncu uyanır.

- ◆ Güvende olmak şu demektir: oyuncunun kanaması yoktur, yatağın 320 piksel çevresinde uyanık zombi yoktur, sahada dalga yoktur ve yeni dalganın uyarısına 10 saniyeden fazla vardır. Dinlenmiş oyuncu yatamaz.
- ◆ Uykusu dolan oyuncu kendiliğinden kalkar. Şafak, alacakaranlık, dalga uyarısı, üsse inen vuruş, alınan hasar ve 150 pikselden yakına gelen arayan bir zombi de uyandırır.
- ◆ Zaman yalnız oyuncu uyurken 4 kat akar. Son dalga temizlenip çevre durulunca oyuncu yatağa girip sabahı öne alabilir; uyanık kalan için saat gerçek hızındadır.

**Kızıl Gece:** 3., 6. ve 9. gece sürü 5 ayrı yönden gelir. Uyarı üç adımda verilsin: sabah gün sayısı kırmızı olur, öğleden sonra gök gürler, alacakaranlıkta gök kızarır. 10. gece finaldir.

◆ Uyarı yalnız renkle verilmez: kırmızı gün sayısının yanında bir ay simgesi durur. Öğleden sonraki gürültü uzaktan ve yağmursuz gelir, sesleri bastırmaz.

### İlk 10 dakika

Ayrı bir öğretici ekranı yapma. İlk gün, oyuncuya oynarken öğretsin:

| An | Olay | Öğrenilen |
| --- | --- | --- |
| 0:00 | ◆ Oyuncu itfaiyede uyanır, fener ve levye yanındadır (ilk metin: fener ve levye bulur) | Yürüme, etkileşim |
| 1:00 | ◆ Garajın karanlık ucunda tek bir Aylak (ilk metin: kapının ardında) | ◆ Işık kuralı, yakın dövüş (ilk metin: ses, yakın dövüş) |
| 2:30 | Karşıdaki bakkal | Yağma, çanta, gürültü |
| 4:30 | Kırık pencereye ilk barikat | İnşa |
| 6:00 | Jeneratör çalışır, projektör yanar | Işık kuralı |
| 7:30 | İlk gece, iki yönden küçük bir sürü | Savunma |

- ◆ Her adımın en çok sekiz sözcüklük bir ipucu vardır. İpucu, oyuncu işi birkaç saniye içinde kendi başına yapmazsa görünür, 14 saniye kalır ve bir daha gelmez; yalnız ilk akşamın işleri dinlenip yeri gelince döner. Hikâyenin hedefi, önceki biter bitmez adıyla ve ipucuyla görünür; yeni günün ilk 7 saniyesinde gecenin satırını bekler. Başında, işi yapan tuş ya da düğme oyuncunun elindeki cihaza göre yazar; aynı etiket defterde de durur. Barikat ipucunun süresi kırık pencereye 160 pikselden yakınken işler.
- ◆ Yatak, soğuk bir jeneratör, bir projektör ve içinde 6 odun, 1 su, 2 mum, 1 işaret fişeği olan bir sandık itfaiyede hazır durur. Jeneratörün deposunda 3 yakıt vardır.
- ◆ Yeni oyunun ilk sekiz saniyesinde oyuncunun başının üstünde “Sen” yazar. Dört karodan yakın, aynı evdeki kullanılabilir eşya yüksek bir şeyin ardındaysa altın gölgeyle görünür.
- ◆ İlk günün bir adımı ancak oyuncu onu gerçekten yapınca çizilir: bakkal adımı dükkâna girince, raf adımı dükkândaki bir dolap açılınca biter.
- ◆ Dersler bitince 20.00’ye kadar kendini işaretleyen dört iş kalır: kapılara barikat, sabaha yeten yakıt, çantada bir bandaj, kapalı kapı ve sağlam pencere. Ekranda sayısı ve sıradaki iş, defterde bütün liste yazar.
- ◆ İlk günün kalanında defter insan aramayı, aküyü ve lastiği de önerir; 18.00’de hedef yine ilk gecedir.

## 3. Görsel stil

Hedef: eğik kuşbakışı bakılan, düşük çözünürlüklü, nesneleri her açıya dönebilen piksel bir dünya. Modeller küçük voksel hacimlerdir; yatay dilimlere ayrılır ve alttan üste çizilir (sprite stacking). Oyun motoru ve 3B kitaplığı kullanma, Canvas 2D yeterli. Depoda `docs/hedef-gorunum.png` varsa oyun ondan aşağı görünmesin.

*Görsel: 8. gece, hedef görüntü (ilk metnin kapağı).*

*Görsel: Hedef görüntüden iki ayrıntı: ışıklı tabela ve pencere, 1 piksel koyu çerçeveli karakterler. Görüntünün tamamı kapaktadır.*

### Tuval

- ◆ İç yükseklik yatay ekranda yaklaşık 270 pikseldir. Dikey telefonda ölçü genişliktir ve yaklaşık 292 pikseldir (ilk metin: iç yükseklik 480). Büyütme tam sayı olur: `k = max(1, round(kisaKenar * dpr / hedef))`. Kısa kenar yatay ekranda yükseklik, dikey ekranda genişliktir.
- ◆ İç görüntü 190.000 pikseli aşarsa büyütme artar; çok geniş ekranda çizim yükü böyle sınırlı kalır.
- `image-rendering: pixelated` kullan, yumuşatmayı kapat, çizim konumlarını tam piksele yuvarla.
- Kameranın kesirli kaymasını tuvalin CSS `transform` değerine ver. Görüntü titremeden akar.
- ◆ Üç tuval üst üste durur: dünya, oyuncu ve göstergeler. Oyuncu kendi küçük tuvalinde dünyanın pikselleri arasında kayar, göstergeler ekrana göre ayrı büyütülür.
- ◆ Tuvalin ekrandaki boyu tam piksel hesaplanır. Ekrana yüzdeyle gerilen tuvalde pikseller eşit büyümez.

### Modeller

- Modelleri koddan üret. 1 kare 16 pikseldir. Ölçüler: insan 13 × 14 × 19, araba 31 × 15 × 12, çam 25 × 25 × 42 voksel. İnsanların başı büyük, gövdesi kalın olsun, küçük boyutta böyle okunur.
- ◆ Bina duvarı türüne göre 24 ile 42 voksel arasında yüksektir, evlerde 30 dolayındadır (ilk metin: hepsi 30), ve en az 4 voksel kalındır. İnce duvar ezilince arasından koyu çizgiler görünür.
- Her dilimi aynı açıyla döndür, dikeyde 0,72 oranında ez, her katta 1 piksel yukarı kaydır.
- ◆ Pişirirken dilimler üst üste boyanmaz: her piksel için yukarıdan aşağı inilir ve rastlanan ilk dolu voksel alınır. Görüntü aynıdır, arada boşluk kalmaz. Pişen resim her pikselin yüksekliğini de saklar.
- Işık sol üstten gelir. Üst yüzler tam parlaktır. Yan yüzler yüzde 72 parlaklıktadır ve yöne göre yüzde 16 oynar. Göz, far ve yanan pencere gibi ışıklı vokseller gölgelenmez.
- ◆ Modelleri açılarına göre atlasa pişir: karakter 16 açı × 4 yürüme karesi, araç 48 açı, projektör 32 açı, bina parçası 8 açı (ilk metin: 16). Sık görülenler yüklerken, ötekiler ilk görüldüklerinde pişer.
- Pişen görüntünün kenarını sertleştir ve 1 piksel koyu çerçeve çiz (`#14121E`).
- ◆ Kaya blokları ayrı ayrı çerçevelenmez: birbirine değenler tek dağ olarak çizilir, araya çizgi yalnız biri öndekinden 7 pikselden çok alçaksa girer.
- Binaları 16 piksellik parçalardan kur: duvar, köşe, pencere, kapı, çatı, mobilya. Parçalar birbirine 1 piksel binsin, dikiş görünmesin.
- Oyuncu binaya girince çatı parçalarını gizle. Tavan açılır, içerisi görünür.
- ◆ Çatı titretmeli bir geçişle erir. Kameraya yakın dış duvarlar 8 voksele, iç bölmeler 12 voksele iner; oda böyle bütünüyle görünür.
- ◆ Beşik çatıda duvar kiremidin 2 piksel altında biter. Kiremit sıraları ekranda üç pikselden sık durmaz; yandan bakınca yalnız her ikinci ya da dördüncü sıra çizilir.
- Tabela yazısını voksel yapma. Duvarın ekrandaki eğimine göre ayrı katman olarak piksel piksel çiz.
- ◆ Harfler ekranın tam piksel sütunlarına oturur. Levha, en dar açıdan bakınca da kalın harfe yetecek kadar uzundur; beşik çatıda saçağın üstünde durur, arkası ahşaptır.

### Zemin

- Zemini 128 × 128 piksellik parçalar hâlinde üret ve önbellekte tut. Her malzemenin 4 tonu olsun, tonlar 4 × 4 Bayer titretmesiyle karışsın.
- Malzemeler: asfalt, kaldırım taşı, toprak, çamur, çim, orman zemini, fayans, ahşap, su.
- ◆ Eklenen malzemeler: avlu taşı, çakıl, kum, çaylık, tarla, kaya, beton, kalas, linolyum, halı, sac.
- ◆ Açık suyun kıyısı, köpüğü ve derinliği vardır: karadan uzaklaştıkça koyulaşır, üstünde kısa dalgalar belirip söner. Gün batımında da mavi kalır.
- Kan, lastik izi, ayak izi ve yanığı doğrudan zemin parçasına işle.
- ◆ İzler dünya koordinatıyla saklanır; kamera dönünce yeni açıya göre yeniden işlenir. İz taşıyan kare sayısı 900’ü geçince en eskisi silinir.
- ◆ Karda insan, zombi, hayvan ve araç iz bırakır. Bu izler ayrı tutulur, her yönden aynı görünür ve karla birlikte gider.

### Işık katmanı

- ◆ Işık yazılımla, piksel başına hesaplanır ve 4 × 4 titretmeyle basamaklanır (ilk metin: ayrı tuvalde `lighter` ile ekle, `multiply` ile bindir). Geçişler bulanık değil piksellidir, her duvar kendi önündeki ışığı alır.
- ◆ Ekrandaki parlaklık bölüm 5’teki kuralın eğrisini izler: seviyenin 0,5 olduğu sınır gözle seçilir. Işık haritasının bir gözü 2 piksel, düşük kalitede 4 pikseldir.
- ◆ Elektrik ışıkları üst üste toplanır, ateşler toplanmaz: her noktada yalnız en güçlü ateş görünür.
- ◆ Ortam renkleri: gündüz beyaz; akşam saate göre 17:30 `#FFE6C8`, 18:00 `#F6BE90`, 18:30 `#C6968E`, 19:00 `#9282A8`, 19:30 `#68689C`; gece `#40467C`, Kızıl Gece `#782C34`. Kızıl Gece'den önce gök 15:00'ten başlayarak kızarır: 18:00 `#F2A686`, 19:00 `#AA5C5C`. Bu yalnız görüntüdür, kuraldaki gün ışığı 18:00'e kadar tamdır. (ilk metin: alacakaranlık `#FFC496` renginden `#9696C8` rengine)
- ◆ Bina içleri gündüz `#585866`, gece `#20223A` ile dolar.
- ◆ Bütün ışıklar duvarda kesilir (ilk metin: yalnız el feneri, projektör ve araç farı, 2B görünürlük çokgeni ile).
- Koninin kenarını yumuşat. Işık huzmesini sahnenin üstüne çok hafif bir parlama olarak da ekle, karanlıkta böyle okunur.
- Zombi gözlerini, namlu alevini ve ateşi ışık katmanından sonra çiz. Karanlıkta önce gözler görünsün. ◆ Düşen zombinin gözü söner: karanlıkta parlayan her göz ayakta birine aittir.
- ◆ Oyuncuyu kovalayan yakın zombinin kenarı karanlıkta ince ve soluk bir çizgiyle belirir. Asit halkası, soru işareti ve ünlem de ışıktan sonra çizilir.

### Okunurluk ve canlılık

- ◆ Nesneler piksel başına yükseklikle örtüşür (ilk metin: ekrandaki y değerine göre arkadan öne sıralama). Sonuç aynıdır, sıralama hatası olmaz.
- ◆ Oyuncu bir şeyin arkasında kalınca krem çerçevesi ve iki pikselde bir altın noktasıyla üste çizilir; ne kadar örtülürse o kadar belirginleşir, çerçeve yüzde 38'den 88'e çıkar. Önünde biri duruyorsa yalnız çerçevesi görünür.
- ◆ Çatının, duvarın ya da ağacın arkasında kalan kişi düz, titretmeli bir gölge ve açık gözlerle görünür. Bu, yedi karodan yakın ve uyanık her zombi, kenar işaretinin haber verdiği avcı ile arayıcı, oyuncunun gördüğü ve bizden olan herkes için geçerlidir; kapalı evde uyuyan görünmez. Peşimizdeki kırmızı, arayan leylak, dolaşan soluk, bizden olan yeşildir. Aynı anda en yakın 48 zombinin gölgesi çizilir.
- Kamera başlangıçta −35 derece dönüktür, böylece binaların iki yüzü görünür. 45 derecelik adımlarla döner, geçiş 250 milisaniye sürer.
- ◆ Geçiş ara açılar çizilerek değil, eski görüntünün yenisine titretmeyle karışmasıyla olur. Hareket azaltma açıksa görüntü bir anda değişir.
- ◆ Yeni yön hazır olana kadar eski görüntü durur, en çok 0,8 saniye. Kamera yerinde dururken iki komşu yön önceden hazırlanır.
- ◆ Görüntü nişan alınan yöne biraz kayar: en çok 48, dokunmatikte 26 piksel.
- Temel paleti 64 renkle sınırla (`src/data/palette.ts`). Gölge tonları bu renklerden türesin.
- Vuruş hissi ver: 60 milisaniyelik duraklama, geri tepme, beyaz parlama, kıymık, hafif ekran sarsıntısı.
- Dünya boş durmasın: kargalar, uçuşan gazeteler, titreyen sokak lambaları, sallanan tabelalar, soba dumanı.

## 4. Oyuncu, kontroller, ihtiyaçlar

### Kontroller

| İş | Klavye ve fare | Oyun kolu | Dokunmatik |
| --- | --- | --- | --- |
| Yürü | WASD ◆ ya da yön tuşları | Sol çubuk | Sol sanal çubuk |
| Nişan al, vur ◆ ya da elindekini kullan | Fare, sol tık | Sağ çubuk, RT | Sağ sanal çubuk, sonuna kadar itince vurur ◆ Görüntüye kısa dokunuş tek vuruştur |
| ◆ İt, elde atılan eşya varsa fırlat | Sağ tık | LT | Silah simgesine dokun |
| Koş | Shift | Sol çubuğa bas | Sol çubuğu sonuna kadar it |
| Eğil, sessiz yürü | ◆ C (ilk metin: Ctrl veya C) | B | Düğme |
| Yuvarlan | Boşluk | A | Düğme |
| Etkileş, topla, ara ◆ Bir basış yeter, basılı tutmak gerekmez | E | X | Yakında bir şey olunca beliren düğme |
| El feneri ◆ Basılı tutunca kısılır | F | Yukarı yön tuşu | Düğme |
| Şarjör değiştir | R | Y | Silah simgesine dokun |
| Kamerayı 45 derece çevir | Z ve X | LB ve RB | İki parmakla çevir ◆ ya da kamera düğmesi: dokununca bir yana, basılı tutunca öbür yana. Yatay telefonda yer varsa düğme yürümeyen başparmağın yanındadır |
| Hızlı yuvalar | 1 ile 6 ◆ ya da tekerlek | Sağ ve sol yön tuşu | Yuvaya dokun ◆ Sargı, ilaç, yiyecek, içecek, pil, kitap ve meşale hemen kullanılır, silah elde kalır |
| Çanta, inşa, harita, defter | Tab, B, M, J ◆ Çanta I ile de açılır | ◆ Görünüm düğmesi çantayı açar, sayfalar LB ve RB ile çevrilir, altta komşu sayfaların adı yazar; sekmesi olan öteki sayfalarda LB ve RB sekmeyi çevirir (ilk metin: Menü düğmesi, sekmeler) | Üst köşedeki düğmeler |
| ◆ Bütün projektörleri birden aç ya da kapat | Q | Aşağı yön tuşu | Üst köşedeki sigorta düğmesine dokun |
| ◆ Sigorta panosu | V | Çantadan sonraki sayfalarda | Sigorta düğmesini basılı tut |
| ◆ Bandaj sar | G | Sağ çubuğa bas | Hızlı yuvasına bir kez dokun |
| ◆ Haritayı ve uzun sayfayı kaydır | Fareyle sürükle, tekerlek, yön tuşları | Sağ çubuk | Parmakla çek |
| ◆ Korna | H | Araçta Y | Araçta silah simgesi |
| ◆ Duraklat | Esc ya da P | Menü düğmesi | Üst köşedeki düğme |

Bütün tuşlar ayarlardan değişebilsin. Dokunmatikte ve oyun kolunda 12 derecelik nişan yardımı olsun.

- ◆ Nişan yardımı gövdenin kenarından ölçülür. Uyuyana, duvarın arkasındakine ve karanlıkta 96 pikselden uzaktakine yapışmaz. Ayarlardan kapanır ya da 18 dereceye çıkar.
- ◆ Ctrl hiçbir işe varsayılan olarak bağlı değildir; Ctrl ile ileri yürümek tarayıcı sekmesini kapatır. İsteyen ayarlardan bağlar.
- ◆ Tuşlar konumlarına göre okunur. Türkçe Q ve F klavyede harfler ayarlarda doğru görünür. Yalnız haritayı büyüten + ve küçülten - yazılan işarete göre okunur.
- ◆ Eğilme aç kapa çalışır: bir basış eğer, bir basış kaldırır. Arama ve onarım da bir basışla başlar, yürüyünce ya da bir daha basınca biter. Koşma, eğilme ve bu işler ayarlardan ayrı ayrı aç kapa ya da basılı tut yapılır.
- ◆ Pencere arkada kalınca, sekme gizlenince, tam ekrandan çıkılınca, telefon çevrilince ya da oyun kolu kopunca bütün tuşlar bırakılır ve oyun durur.
- ◆ Kolda duraklatma ve çanta her zaman bir düğme tutar. Tuş bekleyen sayfa 8 saniye sonra, B ya da Esc ile ya da başka bir yere dokununca vazgeçer.
- ◆ Oyun kolunun çubuğu yürürken 0,24’e, nişanda 0,27’ye kadar hiçbir şey yapmaz, 0,9’dan sonra tam itilmiş sayılır. Tarayıcının düzenini bilmediği kol, bir düğmesine basılana kadar oyuna karışmaz; uçta duran ekseni çubuk değil tetik sayılır ve tuş sayfası kolun tanınmadığını söyler.
- ◆ Telefonun geri hareketi oyundan çıkarmaz: açık sayfayı kapatır, sayfa yoksa oyunu duraklatır. Yakında bir avcı varken oyuna dönüş 3, 2, 1 diye sayılır.
- ◆ Android telefonda oyun tam ekran başlar, ayarlardan kapanır. Oyun sürerken ekran kararmaz. iPhone’da ayarlar “Ana ekrana ekle” yolunu gösterir.
- ◆ Yenen, içilen, sarılan ya da atılan bir eşya eldeyken yuvasının üstünde onu hangi tuşun kullandığı yazar.
- ◆ Dokunuş 0,8 saniyeye kadar yavaş da olsa vuruş sayılır, yeter ki parmak kaymasın. Birlikte konan iki başparmak, şeridin 90 piksel üstüne kadar çubukları tutar, kamerayı çevirmez.
- ◆ Telefon dik tutulunca başparmaklar için görüntünün altında ayrı bir şerit açılır. Düğmeler en az 44 CSS pikselidir, büyüklükleri ayarlanır, solaklar için yer değiştirir.

### Hareket ve dövüş

- Hızlar saniyede piksel: yürüme 62, koşu 100, eğilme 34. Çantanın yüzde 80’i dolunca hepsi yüzde 15 düşer.
- Can 100. Kendiliğinden dolmaz. Bandaj 1,6 saniyede 25, ilk yardım çantası 3 saniyede 70 can verir.
- ◆ Dayanıklılık 100. Koşu saniyede 12, yakın dövüş vuruşu 8 ile 12 arası (ilk metin: 8 ile 14), yumruk 5, yuvarlanma 25 harcar. 1 saniye harcanmazsa saniyede 14 dolar.
- Yuvarlanma 0,2 saniye dokunulmazlık verir. Sürünün içinden kaçmanın yolu budur.
- ◆ İtme 10 dayanıklılık harcar, önündeki en çok 4 zombiyi geri iter ve yarım saniyeye yakın sersemletir.
- Zombi vuruşlarının dörtte biri ısırıktır. Isırık yüzde 30 olasılıkla kanama başlatır. Kanama saniyede 1 can götürür, bandajla durur.
- ◆ Yeni oyunun ilk 90 saniyesinde ne zombi vuruşu ne kanama canı 40’ın altına indirir; yeni gelen, vurmayı öğrenirken ölmez.
- ◆ Kanama 30 saniyede kendiliğinden de durur. Yalnız Aylak, Koşucu, Sürüngen, Zırhlı ve Gölge ısırır.
- ◆ Eldekiyle o an vurulacak olanın çevresinde krem çizgi durur.
- ◆ Barikatın ardına yetişmeyen vuruş ve oyuncunun kendi duvarına dayanan kamyonet, 75 saniyede en çok bir kez kısa bir sözle bildirilir.
- ◆ Köşeye, direğe ya da kapı kenarına takılan oyuncu bastığı yönde çevresinden geçirilir. Açık kapının yanındaki duvara yürüyen kapıya çekilir; yetişilen kapının ve pencerenin köşeleri çizgiyle belli olur.
- ◆ Yakın vuruş ve itme, oyuncunun kendi duvarının üstünden 8 piksel daha uzağa yetişir.

### İhtiyaçlar

| İhtiyaç | Azalma | Sıfıra inerse |
| --- | --- | --- |
| Tokluk | Günde 33 | 5 saniyede 1 can gider |
| Su | Günde 50 | 4 saniyede 1 can gider |
| Uyku | Günde 40. ◆ Yatakta oyun saniyesi başına 0,67 dolar; 40 uyku, 4 kat hızla 15 gerçek saniyedir (ilk metin: yatakta 1 dakikada 40) | Nişan titrer, görüş kenarları kararır |
| Enfeksiyon | ◆ Isırık başına 8 artar (ilk metin: 12). 25 üstünde dakikada 1 artar (ilk metin: 3), altında dakikada 0,5 azalır | 100 olunca oyuncu dönüşür |

- Antibiyotik enfeksiyonu 40 düşürür.
- Yağmurda ıslanan oyuncu üşür ve dayanıklılığı yarı hızda dolar. Ateş başında kurur.
- ◆ Islaklık 0 ile 100 arasıdır: yağmurda saniyede 2,2 artar, kuruda 0,6, ateş başında 9 azalır. 55’i geçince oyuncu üşür. Kalın mont ıslanmayı yarıya indirir, kar daha yavaş ıslatır, kamyonetin içi kurudur.
- 20 saniye ışıksız kalan oyuncu korkar: kalp atışı duyulur, çıkardığı sesin yarıçapı 40 piksel artar.
- ◆ Işıksız, ışık seviyesinin 0,15’in altında olmasıdır. Yanan fener ya da meşale, kamyonetin içi, uyku ve oyuncunun kendi üssünde yanan herhangi bir ışık korkuyu önler. Gündüz yalnız penceresiz odada korkulur.
- İhtiyaçlar ceza gibi durmasın. Tok ve dinlenmiş oyuncu yüzde 10 daha hızlı vurur ve onarır. ◆ Bunun için tokluk, su ve uykunun üçü de 60’ın üstünde olmalıdır.

### Çanta ve ölüm

- 20 yuvalı çanta ve 6 hızlı yuva ile başlanır. Daha iyi çantalar 28 ve 36 yuvalıdır.
- ◆ Bir yuvaya 10 malzeme (ilk metin: 20), 60 mermi ya da 5 ilaç sığar. Yakıt ve kimyasal 5; fişek, tüfek mermisi ve ok 20; çivi 80; pil ve mum 5; yiyecek, su, meşale, molotof, bomba ve işaret fişeği 3; ilk yardım çantası 2 durur. Silah, giysi ve çalar saat tek yuva tutar.
- Ölünce ekranda ne öldürdüğü, kaçıncı gün olduğu ve tek cümlelik bir ipucu görünür.
- ◆ Hikâye modunda oyuncu üssünün yatağında uyanır (ilk metin: son yattığı yatakta). Yatak yıkılmışsa üssün olduğu yerde uyanır.
- Eski bedeni çantasıyla birlikte zombi olarak dolaşır, onu öldüren eşyasını geri alır.
- ◆ En çok üç eski beden kalır ve haritada işaretlidir. Dördüncüsünde en eskisi çantasıyla birlikte kaybolur; üstündeki akü, lastik ve numune gibi hikâye eşyaları yeni bedene geçer.
- ◆ Ölüm yaprağı son 8 saniyeyi en çok üç halkada anlatır: ne duyuldu ya da görüldü, kaç zombi geldi, vuran ışıkta mı karanlıkta mı duruyordu. Kanama, onu açan sürünün yerine sebep sayılmaz. Altında bu ölüme uyan bir öğüt durur.
- ◆ Uyanan oyuncunun canı 60’tır. Tokluk, su ve uyku en az 40, enfeksiyon en çok 20 olur. Yanında levye, bir bandaj ve pili en az yarım bir fener vardır; yatağın 200 piksel yakınında kimse kalmaz, oradakiler 420 piksele kadar avluya dağılmıştır. Yetenekleri sürer, Hamal sırtı’nın 8 yuvası da.
- ◆ Gündüz ölen oyuncu iki saat, yani 65 saniye sonra uyanır; en geç alacakaranlığın dörtte üçünde.
- Gece ölen oyuncu şafakta uyanır, üs o geceki hasarla kalır.
- ◆ Gece ölünce kalan sürünün bütçesi 30 ile çarpılıp en zayıf duvarlara hasar olarak işlenir; ölüp geceyi atlamak dayanmaktan pahalıdır. Lamba, tel, jeneratör ve taret ancak ayakta duvar, kapı ve çit kalmayınca kırılır; yatakla sandığa dokunulmaz. Üstekilerden her biri en çok yüzde 20 olasılıkla yaralanır. O gece atlatılmış sayılmaz.
- Son gece ölürse o gecenin başına döner.
- Tek Can modunda ölüm oyunu bitirir ve kayıt silinir. ◆ Günün Tohumu’nda da böyledir.
- ◆ Ölüm yaprağı ölümün gerçek sebeplerini sırasıyla söyler: gece kuşatmasında oyuncunun dışarıda oluşunu ya da açık kalan yeri, gündüz yalnız kapalı yerdeki karanlığı. İpucu o durumda işe yarayacak tek şeydir. Son gece "yeniden dene" onuncu günün akşamına döndürür.

## 5. Işık ve gürültü

Oyunun kalbi bu bölümdür. Işık zombiyi yavaşlatır ama yerini belli eder. Oyuncu her gece bu takası yeniden düşünsün.

### Işığın zombiye etkisi

Zemini 16 piksellik karelere böl. Her kare için 0 ile 1 arasında bir ışık seviyesi hesapla ve saniyede 10 kez güncelle.

◆ Seviye `tepe * (1 - 0,85 * (uzaklik / menzil)^2)` ile hesaplanır. Kaynaklar toplanır, toplam 1’i geçmez, duvar ışığı keser, koninin kenarı yumuşayarak biter.

| Zombinin durduğu karede | Etki |
| --- | --- |
| Işık 0,5 üstünde | Hızı ×0,65, aldığı hasar ×1,25 |
| Işık 0,15 ile 0,5 arası | Etki yok |
| Işık 0,15 altında | Hızı ×1,25 |
| Gündüz, dışarıda | Yalnız bu satır geçerlidir: hızı ×0,85, algı menzili ×0,7 |

Bina içleri gündüz de karanlıktır, yalnız pencere önü aydınlanır. Zombi, oyuncuyu normalde 140 pikselden görür. Işıkta duran oyuncuyu 210 pikselden, karanlıkta eğilen oyuncuyu 55 pikselden fark eder. Işığı söndürüp saklanmak geçerli bir yoldur.

- ◆ Zombinin görüş açısı 110 derecedir; 26 pikselden yakındakini baktığı yöne bakmadan fark eder. Işıkta ya da yarı ışıkta eğilmek görülme menzilini ×0,65 yapar.
- ◆ Nöbetçi ve taret karanlıktaki hedefi göremez: ışık 0,15’in altındaysa taret ateş etmez, nöbetçinin menzili 60 piksele iner. Taret kurulurken menzil halkasının hiçbir lambanın yetişmediği yanı gri ve kesik çizilir.
- ◆ Uyuyan zombiye 1,5 saniye fener tutmak onu uyandırır.
- ◆ Düğmesi basılı tutulan fener kısılır: 85 piksel aydınlatır, uyuyanı uyandırmaz, taşıyanı ışıkta saydırmaz ve pili yarı hızla harcar. Gündüz açık unutulan fenerin pili yarıya inince bir kez söylenir.

*Görsel: Işığın zombiye etkisi. Solda karanlıktaki zombiler hızlıdır, önce gözleri görünür. Sağda ışıktakiler yavaşlar ve daha çok hasar alır.*

### Işık kaynakları

| Kaynak | Menzil (piksel) | Ne kadar sürer | Isı (saniyede) | ◆ Tepe | ◆ Parıltı puanı (dışarıda) |
| --- | --- | --- | --- | --- | --- |
| Mum | 36 | 5 dakika | 0,05 | 0,4 | 0,2 |
| El feneri | 170, 45 derece koni | Pil başına 4 dakika | 0,1 | 0,95 | 0,3 |
| Meşale | 70 | 5 dakika | 0,1 | 0,45 | 0,3 |
| Kamp ateşi | 90 | Odun başına 45 saniye | 0,2 | 0,45 | 0,7 |
| İşaret fişeği | 140 | 30 saniye | Tek seferde 15 | 1 | 2 |
| Projektör | 240, 50 derece koni | 2 güç harcar | 0,3 | 1 | 1 |
| Araç farı | 220, 55 derece koni | Akü bitene kadar | 0,3 | 1 | 1 |
| Sokak lambası hattı | Lamba başına 110 | 4 güç harcar | 0,4 | 0,75 | Hattın tamamı 2 |

- ◆ Ateş zombinin karanlıkta kazandığı hızı geri alır, onu yavaşlatmaz; bunu elektrik ve otuz saniyelik işaret fişeği yapar. Kaç ateş yanarsa yansın, yalnız ateşin aydınlattığı kare 0,45’i geçmez.
- ◆ Projektör 1,2 saniyede tam parlar, 0,3 saniyede söner. Sürü kapıya dayandıktan sonra yakan geç kalır.
- ◆ Akü motor kapalıyken farları 6 dakika besler.

### ◆ Parıltı

◆ Işığın tek bedeli parıltıdır ve tek cümledir: **boş avluda yanan ışık sıradaki dalgayı büyütür.** Sürü kapıdayken ışık bedavadır.

- ◆ Üssün 640 piksel çevresinde yanan dış ışıkların puanı toplanır. İçerideki her ışık 0,2 puandır, içeridekilerin hepsi birlikte 1 puanı geçmez. Toplamın ilk yarım puanı göze batmaz.
- ◆ Avlu, uyarısı yapılmış bir dalga toplanmıyorsa ve sürüden kimse üsse 330 pikselden yakın değilse boştur. Sayım avlu boşaldıktan 5 saniye sonra başlar; şaltere yetişmeye pay kalır.
- ◆ Boş avluda her saniye, yarım puanın üstündeki her puan sıradaki dalganın bütçesini binde 12 büyütür; artış ×1,5’i geçmez. Her dalganın uyarısında ve alacakaranlığın başında sayaç sıfırlanır. Gündüz yanan lambayı kimse görmez.
- ◆ Karanlıkta kalmanın dalgaya indirimi yoktur ve parıltı sürünün geliş yönünü değiştirmez.
- ◆ Alacakaranlıkta ve gece bu artış, dalga sayısının altında yüzde olarak görünür; büyürken kırmızıdır.
- ◆ İlk kez boş avluda ışık bırakılınca oyun bir kez uyarır: “Avlu boş. Şalteri indir, ışık sürüyü çağırır.”
- ◆ Otomatik şalter uyarıdan 3 saniye sonra projektörleri yakar, avlu boşaldıktan 4 saniye sonra söndürür. Kolay’da açık gelir, ayarlardan her zorlukta açılır ya da kapanır.

### Gürültü

Her ses, çıktığı noktadan bir yarıçapa yayılır. Yarıçapın içindeki uyuyan zombi uyanır, uyanık zombi sesin geldiği yere yürür.

| Ses | Yarıçap (piksel) | Ses | Yarıçap (piksel) |
| --- | --- | --- | --- |
| Eğilerek yürüme | 14 | Cam kırma | 240 |
| Yay | 40 | Motor | 380 |
| Yürüme | 45 | Tabanca | 420 |
| Levye vuruşu | 70 | Makineli tüfek | 520 |
| Koşu | 110 | Pompalı | 620 |
| Çivi tabancası | 160 | Dürbünlü tüfek | 760 |
| Jeneratör | 200 | Korna | 800 |
| Kapı kırma | 200 | Boru bombası | 900 |
| ◆ Konuşma | 40 | ◆ Onarım | 90 |
| ◆ Arama | 45 | ◆ Ağaç kesme | 110 |
| ◆ Pencereden atlama, kapı açma | 60 | ◆ İnşa | 120 |
| ◆ Bisiklet | 60 | ◆ Garaj kepengi | 200 |

- Duvar arkasından gelen sesin yarıçapı ×0,6, yağmurda ×0,7 olur. ◆ Karda ×0,9 olur.
- Gök gürledikten sonraki 2 saniyede bütün sesler ×0,4 yayılır. Dikkatli oyuncu ateşi gök gürültüsüne saklar.
- Çalar saat ve korna ile sürüyü başka yere çekmek mümkün olsun.
- ◆ Sese ya da ışığa gelen zombi kaynağını bulursa ona vurur: çalışan jeneratör, yanan projektör, kamp ateşi, meşale ayağı, çalar saat ve son 12 saniyede korna çalan kamyonet. Bir kaynağa aynı anda en çok üç zombi vurur. Gecenin dalgası jeneratörün uğultusuna sapmaz, eve yürür.

### Isı haritası

- ◆ Haritayı 16 × 16 karelik hücrelere böl. Her hücre 0 ile 100 arasında ısı tutar ve saniyede içindeki ısının 200’de birini yitirir (ilk metin: saniyede 0,25 soğur).
- ◆ Her ses, bulunduğu hücreye yarıçapının 150’de biri kadar ısı ekler. Bir hücrede saniyede en çok 3 ses sayılır (ilk metin: aynı kaynak saniyede en çok 3 kez). Adım sesleri ısı eklemez.
- Sürekli sesler ayrı sayılır: jeneratör saniyede 0,15, motor saniyede 0,6 ısı ekler. Işıklar tablodaki kadar ekler.
- ◆ Aynı lambanın bedeli iki kez alınmaz: üssün 640 piksel çevresindeki ışık yalnız parıltıya, daha uzaktaki ışık yalnız ısıya yazılır (ilk metin: hepsi ısıya). İşaret fişeği de böyledir.
- ◆ Çalar saat ve korna ısıya saniyede bir kez yazılır.
- Isı 50’yi geçince çevredeki zombiler o hücreye yönelir.
- ◆ Isı 100 olunca bir Çığırtkan bölgenin tehlikesine göre 4 ile 14 zombiyle gelir (ilk metin: 8 ile 14), hücre 0’a iner ve 150 saniye ısı toplamaz (ilk metin: 40’a düşer). Grup gelmeden 8 saniye önce, geleceği yandan bir çığlık duyulur. 3. günden önce grupta Çığırtkan olmaz.
- Gece saldırısı sürerken ısı ayrı grup çağırmaz. Bunun yerine üssün ısısı o gecenin bütçesini en çok yüzde 10 artırır. ◆ Parıltı bunun üstüne eklenir. Varışı geceye kalacak grup da çağrılmaz.
- ◆ Alacakaranlıkta üssün gürültülü bırakılan yanındaki hücrelerin ısısı toplam 30’u bulmuşsa ilk iki dalganın bir kolu o yandan gelir. Üstte yanan ışık bu hesaba girmez.

### Oyuncuya göster

- Oyuncunun çıkardığı sesin yarıçapını yerde ince bir halkayla çiz. ◆ Halka ayarlardan kapanır.
- Sesi duyan zombinin başında soru işareti, oyuncuyu gören zombinin başında ünlem belirsin.
- Harita ekranında ısısı 50’yi geçen hücreler kırmızı görünsün. ◆ Renk tek başına kalmaz: hücre taranır ve alev simgesi taşır, 75’i geçince tarama sıklaşır ve ikinci alev gelir.
- ◆ Oyuncunun durduğu hücre ısınınca saatin altında bir kulak simgesi belirir: 30’da bir, 50’de iki, 90’da üç dalga.

## 6. Dünya, ganimet, hava, araç

### Harita

- Harita 256 × 256 kare, yani 4096 × 4096 pikseldir. Aynı tohum her zaman aynı haritayı verir.
- Bölgelerin yeri sabittir. Bina planları, ganimet ve zombi yerleşimi tohuma göre değişir.
- 40’tan fazla binaya girilebilsin. Odaları 12 şablondan kur: mutfak, salon, yatak odası, banyo, dükkân, depo, eczane, sınıf, ofis, atölye, hasta odası, koğuş. ◆ Bunlara hol ve garaj eklenir.
- Her binanın en az iki çıkışı olsun. Biri pencere ya da arka kapı olabilir.
- ◆ İtfaiyenin garaj önü araç, bank ve molozdan boş tutulur; kamyonet onarılınca çıkacak yol hazırdır.
- ◆ Kilitli kapı levye ya da balta ister. Cam kırılıp pencereden geçilebilir.

*Görsel: Gündüz yağması. 4. gün, gündüz. Oyuncu yağma için bakkalın kapısında. Çevresindeki kesik çizgili halka çıkardığı sesin yarıçapını, soru işareti sesi duyan zombiyi gösterir.*

| Bölge | Tehlike | Ne için gidilir |
| --- | --- | --- |
| İtfaiye | 0 | Başlangıç üssü. Garajda bozuk bir kamyonet durur |
| Çarşı | 1 | Yiyecek, su, pil, kumaş |
| Evler | 1 | Odun, ilaç, hikâye notları |
| Okul | 2 | Büyük çanta, yetenek kitapları |
| Orman ve göl | 2 | Odun, av, balık, temiz su |
| Sanayi | 3 | Metal, parça, yakıt, kamyonetin aküsü ve lastiği |
| Çay fabrikası | 3 | Kimyasal, büyük depo. İçerisi zifiri karanlık. ◆ Bir laboratuvarı ve penceresiz bir oksidasyon odası vardır |
| Hastane | 4 | Antibiyotik, Doktor, ilk numune |
| ◆ Kontrol noktası (ilk metin: Askerî kontrol noktası) | 4 | Tüfek, zırh, mermi, ikinci numune |
| Radyo kulesi | 5 | Tahliye çağrısı, Telsizci |
| Laboratuvar | 5 | Üçüncü numune ve panzehir. ◆ 8. günün şafağında açılır (ilk metin: 8. günden sonra) |

Gündüz bir bölgedeki zombi sayısı tehlikeye göre değişir: tehlike 1 için 12, 2 için 20, 3 için 30, 4 için 42, 5 için 55. Üçte ikisi uyur.

- ◆ Özel modun kalabalık ayarı bu sayıları da çarpar. Sahnede aynı anda 300, telefonda 120 zombiden fazlası bulunmaz; yer bulamayanlar bölgede sayı olarak bekler. Gündüz bölgeler bu yerlerin en çok dörtte üçünü doldurur, her biri nüfusunun aynı payını gösterir.
- ◆ Orman ve göl bölgesinde su santrali, değirmen, kayıkhane, kulübeler ve iki kamp yeri vardır. Eski bahçelerde ve çaylıkta serender durur, içi aranabilir; çaylık, çay fabrikasının güneybatısındaki yamaçtır.
- ◆ Bölge her şafakta eksiğinin yüzde 60’ını geri alır. Temizlenen yer birkaç gün sakin kalır ama boş kalmaz.
- ◆ Oyuncuya 900 pikselden uzak bölgelerin zombileri yalnız sayı olarak tutulur. Telefonda bu uzaklık yaklaşık 600 pikseldir ve bölgedekilerin yüzde 55’i sahneye çıkar.
- ◆ Alacakaranlığın beşte ikisi geçince uyuyanlar birer birer kalkar: her 5 saniyede yüzde 15’i. Gece uyuyan kalmaz. Şafakta üçte ikisi yeniden yatar, üssün çevresindekiler de.

### Ganimet

- Dolap, çekmece, bagaj, buzdolabı ve cesetler aranabilir. Arama 1,5 ile 3 saniye sürer ve 45 piksellik ses çıkarır. ◆ Dolap boşalınca sayfası kendiliğinden kapanır. Yiyecek çantada tek eşyadır; aramadan sonraki satır, bulunduğu yere göre adını söyler (fırında köy ekmeği, orman kulübesinde kestane).
- Ganimet yerin türüne uysun: eczanede bandaj, mutfakta konserve, atölyede parça çıkar. ◆ Yiyecek ve su en çok mutfak dolabı ile buzdolabında, en az sandık, çöp ve masadadır.
- Şans güvencesi ver. Tabanca en geç 2., pompalı en geç 4. günde bulunur. Üst üste üç arama boş çıkmaz.
- ◆ Penceresiz odalardaki dolaplar boş çıkmaz ve bir eşya fazla verir. Karanlığa girmenin karşılığı budur.
- ◆ Malzeme ve mermi üstünden geçince toplanır, öteki eşyalar elle alınır. Bir kez bulunan silah ve giysi sonra daha seyrek çıkar.
- Hikâye modunda aranan yer yeniden dolmaz. Sonsuz modda 5 günde bir yarısı dolar.
- ◆ Arama bir basışla yakındaki bütün bedenlerde ve çekmecelerde sürer. Kutu açılınca, çanta dolunca, 80 piksel yakına zombi gelince ya da oyuncu yürüyünce durur; ikinci basış ilk kutuda 1,5, sonrakilerde 0,6 saniye sonra keser.

◆ Bazı eşyalar tohum ne olursa olsun yerindedir:

| ◆ Yer | ◆ Kesin bulunan |
| --- | --- |
| Bakkalın kasası | Tabanca ve 24 mermi |
| Çarşı eczanesi | İlk antibiyotik |
| Okul | Revirinde ikinci antibiyotik, dolaplarında 28 yuvalı çanta |
| İtfaiye | Balta, bir işaret fişeği |
| Av bayii | Pompalı ve 8 fişek |
| Sanayi | Kerestecide çivi tabancası ve 40 çivi; tamirci ile depoda birer akü; demirci ile akaryakıtçıda birer lastik |
| Çay fabrikası | Pala, ◆ laboratuvarında 6 kimyasal |
| Hastane | Üç antibiyotik |
| Kontrol noktası | Makineli tüfek ve 30 mermi, çelik yelek, 36 yuvalı çanta |
| Radyo kulesi | Dürbünlü tüfek ve 10 mermi |

Dengeyi şu ortalama günlük gelire göre kur:

| Malzeme | Günde | Malzeme | Günde |
| --- | --- | --- | --- |
| Odun | ◆ 50 (ilk metin: 60) | Tabanca mermisi | 45 |
| Metal | ◆ 45 (ilk metin: 28) | Fişek (3. günden sonra) | 10 |
| Parça | 9 | Bandaj | 2 |
| Kumaş | 8 | Pil | 2 |
| Yakıt | 5 | Yiyecek | 3 |
| Kimyasal | ◆ 5 (ilk metin: 3) | Su | 4 |

◆ Gelir, günde ortalama 38 arama yapan bir oyuncuya göredir.

### Hava

| Hava | Etki |
| --- | --- |
| Açık | Değişiklik yok |
| Yağmur | Sesler ×0,7. Meşale ve ateş yarı sürede söner. Yol kayganlaşır, su toplanır |
| Sis | Oyuncunun da zombinin de görüşü ×0,55. ◆ Görüntüde sis bu mesafenin yarısından sonra koyulaşır ve uzağı örter; çatılar üstünde kalır, gözler ve pencereler soluk görünür. Gece neredeyse gridir |
| Fırtına | Yağmur etkileri, sesleri örten gök gürültüsü, sahneyi bir an aydınlatan şimşek. ◆ Görüş ×0,9 |
| Kar | 8. günden sonra. ◆ İlk kar 8. gün kesin yağar, sonsuz modda şansa kalır. Ayak izi kalır, oyuncu üşür, zombiler yüzde 10 yavaşlar. ◆ Görüş ve sesler ×0,9, ateş beşte bir daha hızlı söner |

Telsiz ertesi günün havasını söyler. Hava geçişi 20 saniye sürer.

- ◆ İlk akşam yağmur yağar; oyuncu yağmurun sesi örttüğünü ilk gece öğrenir.
- ◆ Fırtınada gök 14 ile 34 saniyede bir gürler, şimşekten bir saniye sonra. Kızıl Gece’ye sis planlanmaz.
- ◆ Hava tohumdan ve günün sayısından belirlenir; aynı tohumu aynı modda oynayan herkes aynı havayı görür.

### Araçlar

| | Kamyonet | Bisiklet |
| --- | --- | --- |
| En yüksek hız (piksel/saniye) | 190 | 130 |
| Yakıt | 40 saniyede 1 | Yok |
| Taşıma | 24 yuva | 4 yuva |
| Can | 400 | Çarpınca oyuncu düşer |
| Ses yarıçapı | 380 | 60 |

- Kamyonet akü, lastik ve 3 yakıtla çalışır. Oyuncu onu ilk dakikada garajda görür, ikinci ya da üçüncü gün çalıştırır.
- ◆ Kamyonet canının yüzde 55’iyle bulunur. 1 metal 60 can onarır, depo 10 yakıt alır.
- Tutuş yüzeye bağlıdır: asfalt 1, toprak 0,8, çamur 0,6. Islak yüzeyde ayrıca ×0,85. ◆ Karda ×0,8.
- Çarpılan zombi hıza göre 40 ile 160 arasında hasar alır, kamyonet de yıpranır. ◆ Verdiği hasarın yüzde 5’i kendine döner, her çarpma hızını yüzde 8 keser. Ön tampon bunları yüzde 2’ye ve yüzde 4’e indirir.
- Atölyede ön tampon, çatı projektörü ve büyük kasa eklenebilir. ◆ Büyük kasa 36 yuvadır.
- ◆ Boşluk el frenidir. Hızla giderken inmek isteyen önce frene basmış olur. Binince karanlıkta farlar kendiliğinden yanar; motor kapalıyken aküden yer.
- ◆ Kamyonet kapıyı, çiti ve kepengi kırar, oyuncunun kendi duvarlarını ezip geçmez. Zombiler duran kamyonete de vurur.
- ◆ Ağaçların ya da enkazın arasında sıkışan kamyonet, sürücü 4 ile 8 saniye değişik yönlere bastıktan sonra en yakın boş yere kayar. Kepenk, altında biri ya da bir araç dururken inmez.

### ◆ Doğa

- ◆ Balta ağaç ve kütük keser, odun yere düşer. Devrilen ağaç altındakine zarar verir ve ses çıkarır.
- ◆ Su kuyudan, pınardan ve kıyıdan doldurulur; her kaynağın günlük payı vardır ve şafakta dolar.
- ◆ Olta ile balık tutulur, tavşan ve geyik avlanır, bahçelerden sebze ve kestane toplanır, çaylıkta birkaç taze filiz bulunur. Bunların da günlük payı vardır.
- ◆ Ürken kuş sürüsü havalanır ve orada birinin olduğunu 150 piksele duyurur.

## 7. Zombiler ve sürü yönetmeni

### Türler

Hız saniyede pikseldir. Ağırlık, bir dalga kurulurken o türün ne sıklıkla seçileceğini belirler.

*Görsel: On zombi türü. Çoban, sırtında kepenek taşıyan baş düşmandır.*

| Tür | Kısaca |
| --- | --- |
| Aylak | Yavaştır, kalabalık gelir |
| Koşucu | Hızlı koşar, çabuk ölür |
| Sürüngen | Araba altından geçer |
| Çığırtkan | Çığlığıyla sürüyü çağırır |
| Tükürükçü | Uzaktan asit atar |
| Patlak | Ölünce patlar |
| Zırhlı | Önden kurşunu keser |
| Dev | Hücum eder, duvarı ezer |
| Gölge | Işıkta neredeyse durur |
| Çoban | Baş düşman, sürüyü hızlandırır |

| Tür | Can | Hız | Vuruş | Yapıya hasar | Maliyet | Ağırlık | İlk gün |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Aylak | ◆ 30 (ilk metin: 60) | 34 | 10, 1 sn | 4 | ◆ 0,5 (ilk metin: 1) | ◆ 100 (ilk metin: 50) | 1 |
| Koşucu | 45 | 78 | 8, 0,8 sn | 3 | 2 | 16 | 2 |
| Sürüngen | 30 | 26 | 14, 1,2 sn | 2 | 1 | 10 | 2 |
| Çığırtkan | 50 | 48 | Saldırmaz | 0 | 4 | 4 | 3 |
| Tükürükçü | 70 | 40 | 12, 2 sn | 8 | 3 | 9 | 4 |
| Patlak | 90 | 30 | 60, patlama | 150 | 3 | 8 | 5 |
| Zırhlı | 140 | 32 | 12, 1 sn | 5 | 4 | 8 | 6 |
| Dev | 600 | 44 | 30, 1,5 sn | 40 | 12 | 4 | 6 |
| Gölge | 80 | 90 | 14, 0,9 sn | 4 | 5 | 8 | 7 |
| Çoban | 2500 | 36 | 35, 1,6 sn | 40 | 40 | Seçilmez | 10 |

- ◆ Aylak ışıkta bir, karanlıkta iki vuruşta düşer. Toplam can aynıdır, kalabalık iki katıdır; öteki türler onun yanında seyrek gelir.
- Sürüngen araba altından ve alçak çitin altından geçer.
- Çığırtkan oyuncuyu görünce 1,5 saniye hazırlanır, sonra 700 piksellik bir çığlık atar. Hazırlanırken öldürülürse ses çıkmaz.
- Tükürükçü 150 pikselden asit atar. Asit yerde 4 saniye kalır.
- ◆ Asit en az 1 saniye havada kalır ve düşeceği yer halkayla görünür; yerde yandığı sürece halkası da durur, içinde kalana bir kez söylenir. Kaç Tükürükçü olursa olsun havada en çok iki asit bulunur.
- ◆ Asit üstekileri ve oyuncunun yanında yürüyenleri de yakar, oyuncuya verdiğinin yarısı kadar. Asidi düşmesine 0,3 saniye kala fark edip kenara çekilirler, yerdeki asitte ve ateşte durmazlar. Üst üste gelen birikintiler bir kez yakar.
- Patlak ölünce 48 piksellik alanda patlar. Uzaktan vurulursa yanındaki zombileri de alır. ◆ Patlama kapıyı, camı ve çiti de kırar; barikat varsa darbeyi o alır.
- Zırhlı önden gelen kurşunun yüzde 70’ini keser. Arkası, ateş ve patlayıcı zayıf yanıdır. ◆ Resmî bir üniforma değil, hurda demirden zırh ve kaynakçı maskesi taşır.
- Dev hücum edince düz bir çizgide 140 hızla koşar. Duvara çarparsa 2 saniye sersemler. ◆ Çarptığı duvara üç vuruşluk hasar verir. ◆ Kimi kovalıyorsa ona koşar; oyuncuya ya da üstekilerden birine çarpınca da durur.
- Gölge karanlıkta yalnız gözleriyle görünür. Işıkta neredeyse durur ve iki kat hasar alır. ◆ Işıkta hızı ×0,15’tir.
- Çoban baş düşmandır. 160 piksel çevresindeki zombileri yüzde 20 hızlandırır. Işıkta hızı ×0,45 olur. 9. gece uzakta silueti görünür, 10. gecenin beşinci dalgasında üsse gelir.
- ◆ Çoban, canı dörtte üçe, yarıya ve dörtte bire inince 2 saniye hazırlanıp kükrer ve üssün sigortasını attırır. Bu sırada 48 pikselden yakınına düşen bomba, molotof ya da işaret fişeği kükremeyi keser ve onu sersemletir. Kimseyi görmese, canını taret eritse de kükrer.

### Davranış

- Altı durum olsun: uyur, gezinir, sesi araştırır, kovalar, saldırır, sersemler. Her durumun duruşu ve sesi ayrı olsun.
- Görüş alanı 110 derecedir. Duvar görüşü keser.
- Her zombi için ayrı yol hesaplama. Ortak akış alanı kullan: oyuncunun çevresindeki 96 × 96 kare için saniyede 4 kez, üs için bütün haritada bir yapı değişince hesapla.
- ◆ Üçüncü bir alan son yüksek sesin geldiği yere götürür. Oyuncu yerinde durur ve hiçbir yapı değişmezse oyuncu alanı iki saniyede bir yenilenir.
- ◆ Dördüncü alan gece avcıları oyuncunun izine, gündüz ısının çağırdığı grubu çağrıldığı yere götürür. Yalnız gerektiğinde hesaplanır.
- Oyuncunun duvarı yolu kapatmaz, pahalı kılar: geçiş maliyeti duvarın canının 50’de biridir. Sürü zayıf noktayı böylece kendisi bulur.
- ◆ Gövdenin sığmadığı bir aralık yol sayılmaz, sürü çevresinden dolaşır. İki duvar arasındaki dar sokaktan Dev de geçer.
- Bir kareye aynı anda en çok 3 zombi saldırır, ötekiler yana yayılır.
- 12 piksellik ızgarayla zombileri birbirinden ayır, iç içe geçmesinler.
- Bacağından ağır yara alan Aylak yüzde 15 olasılıkla Sürüngene dönüşür.
- ◆ Yakın dövüş vuruşu oyuncunun kendi duvarlarının üstünden geçer. Mermi de kendi duvarlarından, pencereden ve açık kapıdan geçer.

### Yönetmen

Yönetmen, oyuncu dışarıdayken oyunun temposunu ayarlar.

- 0 ile 100 arasında bir gerilim tut. Alınan hasar, yakın dövüş ve çevredeki zombi sayısı artırır. Tehlike geçince saniyede 4 azalır.
- Dört evre dönsün: yükseliş, 3 ile 5 saniyelik zirve, sönme, 30 ile 45 saniyelik dinlenme.
- Dinlenmede yeni grup gelmez. Yönetmen bu arada bir ganimet ipucu, uzak bir ses ya da küçük bir olay sunar.
- Zombi oyuncunun gördüğü yerde, ışıkta ya da kapalı odada doğmaz.

### Gece saldırıları

<!-- denge: src/data/nights.ts -->

| Gece | Bütçe | Yeni tehdit |
| --- | --- | --- |
| 1 | 20 | Aylak |
| 2 | ◆ 32 (ilk metin: 35) | Koşucu, Sürüngen |
| 3, Kızıl | ◆ 54 (ilk metin: 150) | Çığırtkan |
| 4 | ◆ 40 (ilk metin: 90) | Tükürükçü |
| 5 | ◆ 70 (ilk metin: 150) | Patlak |
| 6, Kızıl | ◆ 78 (ilk metin: 350) | Zırhlı, Dev |
| 7 | ◆ 105 (ilk metin: 280) | Gölge |
| 8 | ◆ 120 (ilk metin: 380) | Hepsi bir arada |
| 9, Kızıl | ◆ 204 (ilk metin: 680) | Çoban uzaktan görünür ◆ ve çanını üç kez çalar; vurulamaz, zarar vermez |
| 10, son | ◆ 218 (ilk metin: 780) | Çoban üsse gelir |

◆ Sonsuz modda 10. geceden sonra her üçüncü gece kızıldır. Kızıl gecenin bütçesi `220 * 1,09^(gun - 10)`, yani her gece yüzde 9 artar; sıradan gecenin bütçesi bunun yüzde 80’idir. Bütçe 30.000’de durur.

- Her dalga kendi payıyla zombi satın alır. Türleri ağırlığa göre seç, maliyetini bütçeden düş. ◆ Artan bütçe sonraki dalgaya geçer.
- ◆ Bir gecede ilk kez görülen tür, o gecenin son dalgasında kesin vardır. Son dalganın payı buna yetmezse eksiği önceki dalgalar biriktirir.
- ◆ Dev yalnız gecenin son dalgalarında ve bir dalgada en çok bir tane gelir: 6. ve 7. gece son dalgada, 8. gece son iki, 9. ve 10. gece son üç, sonraki gecelerde son dört dalgada.
- Sıradan gece 5 dalgadır, 46 saniye arayla ve 2 yönden gelir. Paylar yüzde 12, 18, 22, 26, 22. Kızıl Gece ve son gece 7 dalgadır, 33 saniye arayla ve 5 yönden gelir. Paylar yüzde 10, 12, 14, 15, 16, 17, 16. İlk dalga her gece 8. saniyede başlar.
- ◆ 8. gecenin biçimi ayrıdır. Dalgalar 8, 40, 110, 152 ve 196. saniyelerde gelir, paylar yüzde 14, 12, 34, 14, 26’dır. Üçüncü dalga beş yandan toplanır, evin 240 ile 330 piksel uzağında bekler ve bir çığlıkla gelir.
- Zombiler üssün 460 ile 630 piksel uzağında, ekran dışında doğar. ◆ Işığın dışında, 360 piksel kadar uzakta toplanır, dalga başlayınca birlikte yürürler. Çoğu 22 saniye önce yola çıkar; beklerken ışığa yakalanan hemen gelir.
- Her dalgadan 8 saniye önce geliş yönü uğultu ve havalanan kuşlarla belli olur. ◆ Ekranın o kenarında bir yay yanar.
- Aynı anda etkin zombi sınırı masaüstünde 300, telefonda 120’dir. Fazlası sırada bekler. ◆ Önce oyuncunun görmediği en uzak gezinenler sayıya döner ve yerlerini dalga alır.
- ◆ Üssün kapısı, penceresi ya da duvarı açılınca yerin adıyla haber verilir; iki dalga arasında hâlâ açıksa bir kez daha söylenir.

Zorluk bütçeyi çarpar. ◆ Alınan hasarı, ganimeti ve inşa sırasındaki zamanı da değiştirir:

<!-- denge: src/data/game.ts -->

| Zorluk | Bütçe | ◆ Oyuncunun ve duvarların aldığı hasar | ◆ İnşa sırasında zaman | ◆ Ganimet |
| --- | --- | --- | --- | --- |
| Kolay | ◆ ×0,7 (ilk metin: 0,8) | ×0,7 | ×0,3 | ×1,2 |
| Normal | ×1 | ×1 | ×1 | ×1 |
| Zor | ×1,1 | ×1,1 | ×1 | ×0,95 |
| Kâbus | ×1,2 | ×1,2 | ×1 | ×0,9 |

◆ Zorluk süren oyunda da değişir; alınan hasar ayrıca yüzde 50’ye kadar azaltılabilir (bölüm 10, Erişilebilirlik).

*Görsel: Kızıl Gece. 6. gece. Sürü beş yönden geliyor. Atılan molotof sokağı tutuşturmuş.*

### ◆ Gecenin sonu ve üssün dışı

- ◆ Gece üste olmayan oyuncu için de sürü üsse gider. İz üssün 384 piksel çevresinin dışındaysa dalgaların yüzde 30’u izi sürer. Üssün yatağı kırılmışsa ya da üste kimse ve kıracak bir şey kalmamışsa hepsi ize döner. 10. gece hedef oyuncudur.
- ◆ İz, oyuncunun kendini son ele verdiği yerdir: yüksek ses, açıkta yanan ışık ya da attığı bir şey. Üssün 384 piksel çevresinde ise iz hep oyuncunun bulunduğu yerdir. Avcılar izin sonunda bir süre arar, kimseyi bulamayan üsse döner. Üsten uzakta ışığını söndürüp eğilerek uzaklaşan oyuncu kurtulur.
- ◆ Gecenin en az yarısını üssün 384 piksel çevresinde geçirmeyen oyuncu o geceyi atlatmış sayılmaz ve puanını almaz. 10. gece her durumda sayılır.
- ◆ Son dalga temizlenince beklemek gerekmez: çevre durulunca oyuncu yatıp sabahı öne alabilir (bölüm 2). Gecenin son 30 saniyesinde gökyüzü ağarır.
- ◆ Şafakta kalan sürü dağılır, en yakın bölgeye yürür ve oranın uyuyanlarına katılır. Oyuncunun 200 piksel yakınındakiler ve o an vuranlar dövüşü sürdürür. Bir buçuk dakikada varamayan olduğu yere yatar.

### Donanım varsayımı

Bütçeler, ortalama oyuncunun geceye şu donanımla girdiği varsayılarak hesaplandı. ◆ 2, 4, 7 ve 9. geceler ile son beş sütun ilk metinde yoktu.

<!-- denge: src/data/nights.ts -->

| Gece | Duvar canı | Projektör | Dikenli tel | Taret | Nöbetçi | Tabanca mermisi | ◆ Fişek | ◆ Bandaj | ◆ Molotof | ◆ Duvar türü | ◆ Yakın silah |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 300 | 1 | 0 | 0 | 0 | 24 | 0 | 1 | 0 | Ahşap barikat | Levye |
| ◆ 2 | 300 | 1 | 2 | 0 | 0 | 40 | 0 | 2 | 0 | Ahşap barikat | Levye |
| 3 | 500 | 1 | 6 | 0 | 0 | 80 | 0 | 2 | 1 | Takviyeli duvar | Levye |
| ◆ 4 | 700 | 2 | 6 | 0 | 0 | 60 | 8 | 2 | 1 | Takviyeli duvar | Dikenli levye |
| 5 | 900 | 2 | 8 | 0 | 1 | 70 | 10 | 3 | 1 | Takviyeli duvar | Dikenli levye |
| 6 | 900 | 3 | 8 | 1 | 1 | 130 | 16 | 3 | 2 | Takviyeli duvar | Dikenli levye |
| ◆ 7 | 1200 | 3 | 8 | 1 | 2 | 90 | 16 | 3 | 2 | Çelik duvar | Pala |
| 8 | 1600 | 3 | 8 | 1 | 2 | 110 | 20 | 4 | 2 | Çelik duvar | Pala |
| ◆ 9 | 2000 | 4 | 8 | 2 | 3 | 150 | 24 | 4 | 3 | Çelik duvar | Pala |
| 10 | 2400 | 5 | 8 | 3 | 3 | 260 | 30 | 5 | 3 | Çelik duvar | Pala |

Sayılar kaba bir benzetimden çıktı, başlangıç değeridir. Son ayarı Faz 8’deki bot testiyle yap. ◆ Bütçeler gerçek oyunu oynayan botla ayarlandı; ilk metindeki sayılarla en zor gece final değil 9. geceydi. Eski ve yeni değerler `docs/DENGE.md` içindedir.

## 8. Silahlar, üretim, üs kurma

Bütün tarifler altı temel malzemeden oluşur: odun, metal, parça, kumaş, yakıt, kimyasal. Yedincisini ekleme.

### Silahlar

| Silah | Hasar | Saniyede vuruş | Şarjör | Özelliği |
| --- | --- | --- | --- | --- |
| Levye | 25 | 1,6 | Yok | 8 dayanıklılık harcar, kilit açar |
| ◆ Dikenli levye | 32 | 1,6 | Yok | 8 dayanıklılık harcar, kilit açar |
| Mızrak | 30 | 1,3 | Yok | 34 piksel uzağa erişir ◆ 10 dayanıklılık harcar |
| Pala | 35 | 1,8 | Yok | 9 dayanıklılık harcar |
| Balta | ◆ 48 (ilk metin: 45) | 1 | Yok | 12 dayanıklılık harcar, ağaç keser |
| Yay | 55 | 0,9 | 1 | Sessizdir, okların yarısı geri alınır |
| Çivi tabancası | 14 | 6 | 40 | Çivisi metalden yapılır |
| Tabanca | 28 | 4 | 12 | 1,4 saniyede dolar |
| Pompalı | 8 × 14 | 1,1 | 6 | Geri iter |
| Makineli tüfek | 18 | 11 | 30 | Sürüye karşı güçlü, ısıyı hızla yükseltir |
| Dürbünlü tüfek | 95 | 1,2 | 5 | 2 zombiyi deler |
| Alev silahı | Saniyede 60 | Sürekli | 6 saniyede 1 yakıt | Ahşap yapıları da yakar |

- ◆ Alev silahının saniyede 60 hasarının 14’ü hedefin üstünde kalan ateştir; alev çekilince o ateş 3 saniye daha yanar.
- ◆ Menziller piksel olarak: alev silahı 70, pompalı 130, çivi tabancası 160, tabanca 220, yay ve makineli tüfek 240, dürbünlü tüfek 420.
- ◆ Öteki dolum süreleri: yay 1,1, çivi tabancası 1,8, makineli tüfek 2, dürbünlü tüfek 2,4 saniye. Pompalının fişekleri tek tek, yarımşar saniyede girer.

Atılan eşyalar:

- **Molotof** 40 piksellik alanı 5 saniye yakar, saniyede 25 hasar verir.
- **Boru bombası** 60 piksellik alanda 150 hasar verir. ◆ Fitili 1,6 saniye yanar.
- **Çalar saat** 8 saniye boyunca 500 piksellik ses çıkarır ve sürüyü üstüne çeker.
- **İşaret fişeği** 30 saniye ışık verir.
- ◆ Bir eşya en çok 175 piksele atılır.

Dövüş kuralları:

- Nişan 0,6 saniye sabit kalırsa sonraki atış kritik olur ve ×1,5 hasar verir.
- Yakın silah önündeki en çok 3 zombiye vurur ve onları iter.
- Silah aşınır ama dövüş ortasında kırılmaz. Bakımsız silahın hasarı ×0,6’ya iner. ◆ Hasar, silahın durumu dörtte birin altına inince düşmeye başlar. Tezgâhta 1 metal silahı yeniler.
- Eklentiler: susturucu (ses ×0,45, 40 atış dayanır), silah feneri, büyük şarjör, dikenli levye. Kalın mont alınan hasarı yüzde 10, çelik yelek yüzde 25 azaltır. ◆ Büyük şarjör yarısı kadar fazla mermi alır.

### Üretim

| Ürün | Malzeme | Nerede |
| --- | --- | --- |
| Bandaj | 2 kumaş | Elde |
| Meşale | 2 odun, 1 kumaş | Elde |
| 5 ok | 2 odun, 1 metal | Elde |
| Molotof | 1 yakıt, 1 kumaş | Elde |
| ◆ Olta | 2 odun, 1 kumaş | Elde |
| ◆ 2 sıcak yemek | 1 yiyecek, 1 odun | Yanan bir kamp ateşinin başında |
| 40 çivi | ◆ 1 metal (ilk metin: 2) | Tezgâh 1 |
| Dikenli levye | 1 levye, 3 metal | Tezgâh 1 |
| ◆ Mızrak | 3 odun, 2 metal | Tezgâh 1 |
| ◆ Yay | 6 odun, 2 kumaş, 1 parça | Tezgâh 1 |
| ◆ Çalar saat | 2 parça | Tezgâh 1 |
| ◆ Sigorta | 1 parça | Tezgâh 1 |
| ◆ 16 tabanca mermisi (ilk metin: 10) | 1 metal, 1 kimyasal | Tezgâh 2 |
| 4 fişek | 1 metal, 1 kimyasal | Tezgâh 2 |
| ◆ 5 tüfek mermisi | 1 metal, 1 kimyasal | Tezgâh 2 |
| Susturucu | 3 metal, 2 parça | Tezgâh 2 |
| ◆ Silah feneri | 2 parça | Tezgâh 2 |
| ◆ Büyük şarjör | 3 metal, 2 parça | Tezgâh 2 |
| Boru bombası | 3 metal, 2 kimyasal | Tezgâh 2 |
| Alev silahı | 8 metal, 6 parça | Tezgâh 3 |
| ◆ Kamyonete ön tampon | 10 metal | Tezgâh 3, kamyonet üsteyken |
| ◆ Kamyonete çatı projektörü | 6 metal, 2 parça | Tezgâh 3, kamyonet üsteyken |
| ◆ Kamyonete büyük kasa | 12 odun, 6 metal | Tezgâh 3, kamyonet üsteyken |
| İlk yardım çantası | 4 kumaş, 1 kimyasal | Revir |
| Antibiyotik | 3 kimyasal | Revir, Doktor gerekir |

◆ Üsteyken üretim ve inşa, sandıklardaki malzemeyi de kullanır. Tezgâhın ya da revirin 320 piksel yakınında olmak yeter.

◆ Üretim kartı eşyanın ne işe yaradığını tek satırda söyler, sökme düğmesi geri gelecek malzemeyi gösterir.

### Yapılar

| Yapı | Can | Malzeme | ◆ Gereken tezgâh | İşlevi |
| --- | --- | --- | --- | --- |
| Ahşap barikat | 300 | 6 odun | Yok | Ucuz ilk savunma |
| Takviyeli duvar | 900 | 8 odun, 6 metal | 1 | Orta oyunun duvarı |
| Çelik duvar | 2400 | 14 metal, 3 parça | 2 | Son gecelerin duvarı |
| Kapı | 500 | 8 odun, 2 metal | 1 | Yalnız dostlar geçer |
| Dikenli tel | 200 | ◆ 2 metal (ilk metin: 4) | Yok | Hızı ×0,5 yapar, saniyede 6 hasar verir ◆ Üstünden geçildikçe yıpranır |
| Kazık çukuru | 8 kullanım | 8 odun | Yok | Her düşene 45 hasar verir |
| Projektör | 150 | 6 metal, 2 parça | 1 | 2 güç harcar |
| Jeneratör | 300 | 14 metal, 6 parça | 2 | 10 güç verir, 90 saniyede 1 yakıt yakar ◆ Tam yükte. Canının yarısı gidince susar, yeniden çalıştırılabilir |
| Elektrikli çit | 250 | 8 metal, 4 parça | 2 | 3 güç harcar, saniyede 20 hasar verir |
| Taret | 250 | 16 metal, 10 parça | 2 | 3 güç harcar, 170 piksele saniyede 45 hasar verir, 160 çivi alır |
| Yağmur toplayıcı | 150 | 8 odun, 2 kumaş | 1 | Günde 2 su ◆ Yağmur yağdıkça biraz fazlası |
| Sebze tarhı | 100 | 10 odun | 1 | Günde 1 yiyecek |
| Tezgâh, 3 seviye | 200 | Her seviye için 12 odun, 6 metal | Yok | Üretim ve bakım |
| Revir | 150 | 10 odun, 6 kumaş | 1 | Tedavi |
| Yatak | 80 | 6 odun, 4 kumaş | Yok | Uyku ve yeniden doğma |
| Telsiz | 100 | 6 metal, 6 parça | 2 | 1 güç harcar. Haber, hava, yeni insanlar |
| ◆ Depo sandığı | 150 | 10 odun, 2 metal | Yok | 30 yuva; üs seviyesi başına 10 yuva eklenir |
| ◆ Kamp ateşi | 60 | 4 odun | Yok | Işık verir, ısıtır, kurutur, yemek pişirir; en çok 6 odun alır |
| ◆ Meşale ayağı | 40 | 2 odun, 1 kumaş | Yok | Bir meşaleyi elde tutmadan 5 dakika yakar |
| ◆ Sokak lambası hattı | Yok | 4 metal, 2 parça | Yok | Jeneratörün 320 piksel çevresindeki en yakın 3 lambayı besler, 4 güç harcar |

### İnşa kuralları

- Yapı 16 piksellik ızgaraya oturur ve 90 derecelik adımlarla döner. Yerleştirmeden önce yeşil ya da kırmızı önizleme çıkar. ◆ Uygun yerin çizgisi düzdür; uygun olmayanınki kesiktir, çarpı taşır ve nedeni altında yazar.
- ◆ Fare yokken duvar, oyuncunun önündeki 6 ile 44 piksel arasındaki deliğe oturur: açık olan kapalı olandan, tam karşıdaki yandakinden önce gelir. Malzeme bitince yapı elden bırakılır.
- İnşa zamanı durdurmaz. Kolay zorlukta zaman yavaş akar. ◆ Hızı 7. bölümdeki zorluk tablosundadır.
- Onarım saniyede 40 can verir. Sıfırdan onarım malzemenin yarısına mal olur.
- Sökülen yapının malzemesinin yüzde 70’i geri gelir. ◆ Hasarlı yapıdan kalan canı oranında gelir; jeneratör ve taret kuruldukları günün bedeli üzerinden sayılır. Bahçede duran sebze ve toplayıcıdaki su oyuncuya geçer. Kurulalı 20 saniye olmamış son yapı tam bedeliyle geri gelir, yanlış yere konan duvar ceza olmaz. Ondan eskisini sökmeden önce oyun bir kez sorar; sökerken uzaklaşan işi bırakır.
- ◆ Güçlü duvar, zayıf duvarın yerine doğrudan kurulur; eskisi sökülmüş sayılır.
- ◆ Bütün yapılar göğüs hizasındadır; oyuncu duvarının üstünden vurur ve ateş eder. Barikatın arkasında kapalı kalan kapı içeriden açılabilir; vuruş ancak açık kapıdan geçer ve oyun bunu söyler.
- Jeneratör üssün önündeki sokak lambalarını da besleyebilir. Güç yetmezse aygıtlar oyuncunun sıraladığı önceliğe göre kapanır. ◆ Baştaki sıra telsiz, elektrikli çit, taret, projektör, sokak lambalarıdır.
- Üs her binaya kurulabilir. İtfaiye yalnız ilk öneridir.
- Üs seviyesi 1 ile 5 arasındadır: 2 için jeneratör, 3 için revir ve 3 kişi, 4 için çelik duvar ve taret, 5 için 6 kişi ve 2 sebze tarhı gerekir. ◆ Jeneratör çalışıyor olmalıdır. Varılan seviye üs taşınana kadar kalır, yapı yıkılsa da düşmez. Oyuncu bu sayılara girmez, o gün yağmada olan girer.
- Yakıt hem ışığa hem kamyonete gider. Jeneratör gecede 3, kamyonet dakikada 1,5 yakıt yakar, günlük gelir 5’tir. Bu sıkıntıyı koru, oyuncu seçim yapsın. ◆ Jeneratörün yakıtı yüke bağlıdır: 10 güçte gecede 3, boşta 0,9. Deposu 6 yakıt alır.
- ◆ Duvarın hayaleti neyi kapatacağını yazar: pencere, kapı ya da boşluk. Bir yanı açık kalıyorsa ya da hiçbir yeri kapatmıyorsa soluktur ve bunu söyler.
- ◆ Duvar, elektrikli çit, dikenli tel ve kazık çukuru kurulduktan sonra elde kalır, öteki yapılarda eller boşalır. Yapı eldeyken etkileşim tuşu yalnız kapıda çalışır.

*Görsel: Üs, 8. gece. 1 Jeneratör. 2 Projektör. 3 Ahşap barikat. 4 Çelik duvar. 5 Dikenli tel. 6 Nöbetçi. 7 Oyuncu. 8 Kamp ateşi.*

### ◆ Üs nedir, nasıl taşınır

- ◆ Üs, “burası üssüm” denen yatağın çevresindeki 384 pikselliktir. Sürünün hedefi, parıltı ve yeniden doğma bu yatağa bakar.
- ◆ Başka bir yatak gündüz, günde bir kez üs yapılabilir. Yeni üs 1. seviyeden başlar, sokak lambası hattı kesilir, eski yapılar yerinde kalır.
- ◆ Projektör, jeneratör, taret, elektrikli çit, telsiz, tezgâh, revir ve depo sandığı yalnız üsse kurulur. Duvar, kapı, dikenli tel, kazık çukuru, yatak ve ateş her yere kurulabilir. Revir, yatak ve telsiz bina içi ister.
- ◆ Yatak yıkılırsa üs yerinde kalır ama yenisi kurulana kadar orada uyunmaz. Üssün yatağı sökülemez.
- ◆ Toplanmayan su ve sebze en çok üç gün birikir.
- ◆ Kırılan sandığın içindekiler durduğu kareye dökülür, duvarın arkasına düşmez.

### ◆ Şalter, sigorta ve ateş

- ◆ Şalterler jeneratörün 400 piksel çevresinde çalışır. Q bütün projektörleri birden açar ya da kapatır; yeniden basınca en son yananlar yanar.
- ◆ V ile açılan sigorta panosunda projektörler, taretler, çitler, telsiz ve sokak lambası hattı tek tek açılır, kapanır ve sıraya konur. Pano zamanı durdurmaz.
- ◆ Atan sigorta jeneratörün başında değişir: 5 saniyede, yanında yedek sigorta varsa 2 saniyede. Sigorta atıkken Q lambalara dokunmaz, ne yapılacağını söyler; sigorta değişince yananlar yeniden yanar.
- ◆ Yağmur açıktaki ateşi iki kat hızlı söndürür. Üstünden geçen zombi kamp ateşini ezip söndürür; odunun yarısı kalır ve ateş yeniden yakılır.
- ◆ Sigorta panosu, önü karanlık kalan taretin neden ateş etmediğini söyler.

## 9. Hayatta kalanlar, ilerleme, hikâye, modlar

### Hayatta kalanlar

Üste oyuncudan başka en çok 6 kişi yaşar.

| Kişi | ◆ Adı | Nerede bulunur | Üsse katkısı |
| --- | --- | --- | --- |
| Aşçı | Nurten Köse, 62 | Çarşı | Aynı yiyecekle iki kat insan doyurur |
| Çiftçi | Orhan Acar, 70 | Evler | Sebze tarhı iki kat ürün verir |
| Tamirci | Serpil Özer, 47 | Sanayi | Onarım iki kat hızlanır, taret ve jeneratör yüzde 20 ucuzlar |
| Doktor | Merve Tekin, 34 | Hastane | Günde 1 kişiyi iyileştirir, antibiyotik yapar ◆ Gizlenen ısırığı bulur |
| Nişancı | Emre Çakır, 28 | ◆ Kontrol noktası | Nöbette 150 piksele saniyede 18 hasar verir |
| Telsizci | Kerem Ünal, 19 | Radyo kulesi | Saldırı yönünü önceden bildirir, tahliyeyi çağırır |

- Herkesin Türkçe bir adı, iki cümlelik geçmişi, bir korkusu ve bir isteği olsun. ◆ Bu altı kişiden başka 14 yolcu vardır; onlar olaylarla gelir. Eren, Temel, Dursun, Fadime ve İdris adları kullanılmaz, şive taklidi yapılmaz.
- Her sabah görev verilir: nöbet, onarım, üretim ya da yağma. Yağmaya giden akşam döner. ◆ Beşinci görev dinlenmedir: yara çabuk kapanır, moral biraz düzelir. Görev değiştirilmezse sürer.
- Bölgenin tehlikesi arttıkça yaralanma olasılığı yüzde 5’ten yüzde 25’e çıkar. ◆ Yağmacı, tehlikenin iki fazlası kadar eşya getirir.
- ◆ Sıradan nöbetçi 120 piksele saniyede 9 hasar verir. Karanlıktaki zombiyi Nişancı da ancak 60 pikselden görür.
- Kişi başına günde 1 yiyecek ve 1 su gider. Oyuncuda bir yiyecek 35 tokluk, bir su 50 su verir. ◆ Akşam sofrası sandıklardan kurulur, çantadan bir şey alınmaz.
- Moral 0 ile 100 arasındadır. Sıcak yemek, ışık ve yatak yükseltir. Ölüm, açlık ve karanlık düşürür. 25 altında kişi kavga çıkarır ya da ayrılır. ◆ Önce kavga çıkar; moral düzelmezse kişi ertesi sabah ayrılır.
- ◆ Korkusu başına gelenin morali günde bir kez 10 düşer. Büyük isteği gerçekleşenin morali bir kez 20 yükselir. Gerçekleşen istek, günüyle birlikte kişinin defterdeki sayfasında kalır.
- Isırılan kişi bunu saklayabilir. Oyuncu fark edince tedavi, karantina ve gönderme arasında seçim yapar.
- ◆ Isırık bir gün sonraki gece kazanır: kişi önce 25 saniye inler, sonra zombi olarak kalkar. Antibiyotik onu hemen iyileştirir. Karantina iki gün sürer; kişi yüzde 50, başında doktor varsa yüzde 80 olasılıkla kurtulur.
- Ölen geri gelmez. Adı üssün duvarına yazılır.

### Seviye ve yetenekler

- Deneyim puanı: zombi başına maliyetinin 5 katı, arama başına 2, geçirilen gece için 50, kurtarılan kişi için 60.
- ◆ Zombi puanı kimin öldürdüğüne bakmaz: tuzakla ve taretle savunan oyuncu da seviye atlar.
- ◆ İlk günün on iki dersi 10’ar puandır ve birlikte tek seviye eder. Hikâyenin her adımı ve üssün her yeni seviyesi 80 puandır.
- n numaralı seviye 80 + 40 × n puan ister. Oyuncu hikâyenin sonunda 20. seviye dolayında olur.
- Her seviyede rastgele üç yetenek çıkar, oyuncu birini seçer. Okuldaki 3 yetenek kitabının her biri bir seçim daha verir. ◆ Seçim ancak çevre sakinken, elde yapı ya da yarım iş yokken ve can düşmezken yapılır. Üste kimse yaşamıyorken en çok bir Birlik kartı çıkar. Bütün yetenekler alınınca her seviye küçük bir kalıcı artış verir.

| ◆ Dövüş (ilk metin: Savaş) | Hayatta kalma | ◆ Yapı (ilk metin: Mühendis) | ◆ Birlik (ilk metin: Lider) |
| --- | --- | --- | --- |
| Yakın silah yüzde 15 hızlı | Adım sesi ×0,6 | Onarım ×1,5 | Moral yüzde 20 yavaş düşer |
| Kritik nişan 0,35 saniyede | Karanlıkta görüş +40 piksel | Jeneratör yüzde 25 az yakar | Nöbetçi menzili +30 piksel |
| İtme gücü iki kat | Açlık ve susuzluk ×0,75 | Projektör konisi +15 derece | Yağmacı 1 eşya fazla getirir |
| Şarjör süresi ×0,7 | Dayanıklılık +25 | Sökümde malzemenin tamamı | Herkes bandaj yapabilir |
| Günde bir kez 1 canla ayakta kalır | Enfeksiyon ×0,6 | Motor ve jeneratör sesi ×0,6 | Yaralıyı taşırken yavaşlamaz |
| Yakın silah 5 zombiye vurur | Çanta +8 yuva | Taret yarı çivi harcar | ◆ Her gün çerçi uğrar (ilk metin: bir tüccar) |

Her yeteneğe kısa bir ad ve 12 × 12 piksellik bir simge ver.

◆ Adlar, tablodaki sırayla:

- ◆ Dövüş: Eli çabuk, Soğukkanlı, Sağlam omuz, Çevik parmak, Son nefes, Geniş savuruş.
- ◆ Hayatta kalma: Yumuşak adım, Gece gözü, Aza kanaat, Geniş nefes, Sağlam bünye, Hamal sırtı.
- ◆ Yapı: Usta eli, Tutumlu, Geniş huzme, Söküm ustası, Sessiz motor, Cimri taret.
- ◆ Birlik: Sakin ses, Yüksek nöbet, İyi izci, Herkes sağlıkçı, Güçlü sırt, Çerçi dostu.

### Olaylar

Yönetmen günde 1 ya da 2 olay seçer. Hiçbir olay uyarısız gelmez. ◆ On günün takvimi tohumdan birlikte çekilir; iki büyük olay aynı güne düşmez.

| Olay | Ne olur |
| --- | --- |
| Helikopter | 6. ile 8. gün arasında bir kez geçer, ◆ sesi en çok 45 zombiyi yola çıkarır (ilk metin: bütün bölgelerin zombisini). Telsiz bir gün önce haber verir. ◆ Haberi itfaiyenin eski telsizi verir, üste telsiz kurulmuş olması gerekmez |
| Yardım kolisi | Dumanla iner, sürü de görür. ◆ Yiyecek, su, bandaj, 20 tabanca mermisi, iki işaret fişeği ve bir antibiyotik taşır ◆ 10. günün olayı her zaman budur |
| ◆ Çerçi (ilk metin: Tüccar) | Öğlen üsse gelir, takas yapar. ◆ 3 ile 5. ve 7 ile 9. günler arasında birer kez gelir, 130 saniye bekler, sattığına değerinin 1,25 katını ister. Evde yapılmış eşyaya içindeki malzeme kadar değer biçer. Çerçi dostu yeteneği olana, yetenek alındıktan sonraki ilk öğleden başlayarak her gün uğrar |
| ◆ Yaralı yolcu (ilk metin: Yaralı yabancı) | Üsse taşı ya da bırak. Taşırken hız ×0,6 olur. Yüzde 30 olasılıkla ısırığını saklar. ◆ Yakından bakan bunu sezer: ısırılan bir elini göstermez |
| Sigorta attı | Gece ışıklar söner, sigorta 5 saniyede elle değişir. ◆ Lambalar 12 saniye önceden titrer. Kızıl Gece’de ve son gece olmaz |
| Sis gecesi | Görüş ×0,55, sesler öne çıkar |
| Göçen sürü | 60 zombi haritayı baştan sona geçer. Saklan ya da yönlendir. ◆ Yolu üsten en az 410 piksel uzaktan geçer |
| Telsizden çağrı | Bir evde biri yardım ister. Doğru da olabilir, tuzak da. ◆ Yüzde 60’ı doğrudur. Tuzakta ses aynı cümleyi aynı aralıkla yineler |
| Şifreli kasa | Şifre, evlerdeki notlara dağılmıştır. ◆ Üç rakamdır; 5, 6 ve 7. notlarda yazar |
| Yangın | Bir mahalle yanar. Gece aydınlık olur, ısı yükselir. ◆ Duman 60 saniye önce görünür. Üssün 760 piksel yakınında yangın çıkmaz |
| Sokak köpeği | Beslenirse üsse katılır, 200 pikselden gelen zombiye havlar |
| Kuşlar sustu | 60 saniye sonra bir grup gelir |

◆ **Şafak panosu:** 2. günden başlayarak her şafakta panoda üç iş görünür ve haritada bayrakla işaretlenir. Her biri bir bölge ve kesin bir ödül söyler, akşama kadar geçerlidir. Ödül, o malzemenin bir günlük gelirinin 0,8 ile 1,2 katıdır ve tehlikeyle büyür.

### Hikâye ve sonlar

Kasabanın sırrı 20 kısa notla çözülür: Elektriği arıza kesmedi. Santralin son nöbetçisi, sürü ışığı görüp gelmesin diye şalteri kendi eliyle indirdi. Şimdi kurtulmanın yolu ışıkları yeniden yakmaktır.

- ◆ Santral, göl kıyısındaki su santralidir. Elektrik 4 Ekim saat 22.40’ta kesilir; 1. gün 5 Ekim, 10. gün 14 Ekim’dir.
- ◆ Büyük şalter türbinin yanındaki konsoldadır ve denenebilir. Tek elin yetmediğini söyler; “Kalmak” sonunun koşulları sağlanınca onuncu sabahı gösterir.
- ◆ Çoban’ın hikâyesi: sonbaharda sürüsünü yaylalardan kasabaya indirir. 7. gün telsiz yükseklere erken kar düştüğünü söyler, 8. gün kar kasabaya iner, 9. gece Çoban’ın silueti ve çanı belirir, 10. gece kendisi gelir.
- ◆ Hastalığın kaynağı çaya, yağmura, suya ya da ışınıma bağlanmaz. Deprem, sel, heyelan ve maden sahnesi kurulmaz.

Son gece, yani 10. gece, her zaman üste savunulur. Sabaha çıkan oyuncunun sonu, o güne kadar yaptıklarına bağlıdır:

| Son | Koşul | Kapanış |
| --- | --- | --- |
| Tahliye | Radyo kulesi 20 metal ve 8 parçayla onarıldı, Telsizci üste | Şafakta helikopter iner |
| Panzehir | Üç numune laboratuvara ulaştı ◆ ve orada birleştirildi | Çoban’ın sürüye etkisi kesilir, kasabada kalanlar iyileşir |
| Kalmak | Üs seviyesi 5 ve ◆ oyuncudan başka 6 kişi | Şalter kaldırılır, bütün kasaba aydınlanır |
| Yalnız şafak | Hiçbiri | Oyuncu yola çıkar |

Birden çok koşul sağlanırsa oyuncu seçer. Sonuç ekranı gün gün özet verir ve 1200 × 630 piksellik paylaşılabilir bir kart üretir.

- ◆ Kaybolan bir numune ertesi sabah bulunduğu yere döner; panzehirin yolu kapanmaz.
- ◆ Sonuç ekranı, üste yaşamış herkesin ve köpeğin sonunu birer cümleyle anlatır.
- ◆ Hikâyenin hedefleri sıra beklemez. Ekranda tek ana hedef durur; defter o gün yapılabilen ötekileri “Bunlar da yapılabilir” başlığında yeri, gereği ve yararıyla sıralar, yıldız seçilene döner. Hangisi yapılırsa o anda sayılır. Kasabanın öbür ucundaki kule, telsizci, numuneler ve laboratuvar 5. günden önce kendiliğinden ana hedef olmaz, defterden seçilir.
- ◆ Kapanan son o anda söylenir ve defterde nedeniyle kalır: telsizci ölünce Tahliye kapanır, altı kişi kalmayınca Kalmak zora girer. Panzehir kapanmaz.

### Modlar

| Mod | Kural |
| --- | --- |
| Hikâye | 10 gün, 4 son |
| Sonsuz | Gün sınırı yok, kişisel rekor tutulur ◆ Olay takvimi on günde bir yeniden çekilir. Rekor yalnız dayanılan geceleri sayar, ölüp uyanılan sabah sayılmaz; yeni oyun sayfasında Sonsuz’un altında, sonsuz oyunun defterinde ve sonuç sayfasında yazar |
| Günün Tohumu | Herkes o gün aynı haritayı, ◆ havayı ve olayları oynar, tek deneme hakkı vardır ◆ Zorluk Normal’dir, ölüm oyunu bitirir, gün oyuncunun kendi takvimiyle değişir. |
| Tek Can | Ölüm kaydı siler. Hikâye ve Sonsuz ile birlikte seçilir ◆ Özel modda da seçilebilir |
| Özel | Zombi sayısı, zombi hızı, ganimet ve gece uzunluğu ayarlanır ◆ Sınırlar: sayı ×0,4 ile 2, hız ×0,7 ile 1,3, ganimet ×0,5 ile 2, gece ×0,5 ile 1,6. |

Ayrıca 24 başarım olsun. Yarısı beceriyi, yarısı merakı ödüllendirsin.

◆ Hikâyenin dört sonundan aynı kasabada sonsuz oyuna geçilir; oyun on birinci sabahtan sürer. Günün Tohumu sürdürülemez. Kuralları değiştirilmiş oyunun geceleri rekora sayılmaz.

## 10. Arayüz, ses, erişilebilirlik

### Arayüz

- Oyun ekranı sade kalsın: sol üstte gün, saat ve dalga, sol altta can ve dayanıklılık, altta 6 hızlı yuva, sağ altta mermi. Yerleşim `docs/hedef-gorunum.png` görüntüsündeki gibidir.
- ◆ Telefonda can ve dayanıklılık da sol üste geçer, altta başparmaklara yer kalır.
- Tokluk, su, uyku ve enfeksiyon simgeleri yalnız değer kötüleşince belirsin. ◆ Tokluk, su ve uyku 40’a inince görünür; simgenin altındaki nokta sayısı ne kadar kötü olduğunu söyler: 40’ta bir, 20’de iki, 0’da üç. Kanama, üşüme ve korku da aynı sırada durur; dik telefonda bu sıra çubukların yanındadır.
- ◆ O anki görev yalnız 1. gün üst kenarın ortasında yazar. Sonra yalnız ipucu çıkar, görevler defterde durur. Hedefin yönünü kenarda bir yıldız ve metre olarak uzaklığı gösterir (16 piksel 1 metredir); ilk günden sonra yıldız yalnız gündüz durur, alacakaranlıktan sonra evin yolu görünür. Hedef görüntüye girince yıldız küçülür ve onun üstünde asılı durur; hedefe bir kapıdan gidiliyorsa önce o kapının üstünde. Telefonda satırlar başparmağın düğmelerinin yanında biter.
- ◆ Görüntünün dışından gelen avcı kenarda göz simgesiyle ve sayısıyla, sıradaki dalga yayla gösterilir. Göstergenin ya da bir düğmenin altında kalan avcı da böyle görünür. Gece yaklaşırken uzaktaki oyuncuya üssün yönü ve uzaklığı görünür.
- ◆ Görüntünün dışından gelen asit ya da patlama oyuncuya değince ekranın o kenarı 1,2 saniye kızarır.
- ◆ Haberler ve altyazılar göstergenin boş bıraktığı yerde durur: can çubuğunu, yuvaları, saati, hedefi ve oyuncuyu, açık sayfada başlığı, düğmeleri ve sekmeleri örtmez. Telefonda haberler teker teker gelir. Sığmayan haberin harfi küçülür, uzunu iki parçada gelir. Sayfa açıkken yakındaki eşyanın ipucu çizilmez.
- ◆ Görevlerin söylemediği şeyler birer kez, ilk işe yaradıkları anda söylenir: koşmak, itmek, yuvarlanmak, avlu boşken ışık, ısırık, kenardaki gözler, kulak işareti, gündüz jeneratör, sigorta panosu, harita, görüşü çevirmek. Kendiliğinden yapana söylenmez. Dövüşte söylenen söz, nedeni geçince kalkar.
- ◆ Alacakaranlıkta saatin yanında geceye kalan süre yazar.
- Oyun ekranının bilgilerini tuvale çiz. Menüleri, çantayı ve ayarları HTML ile kur; böylece klavye odağı ve ekran okuyucu çalışır.
- Ekranlar: ana menü, kayıt yuvaları, yeni oyun, çanta ve üretim, inşa çarkı, harita, defter, telsiz, ayarlar, ölüm, sonuç, yapımcılar. ◆ Eklenenler: sigorta panosu, yetenek seçimi, takas, konuşma, duraklatma, başarımlar.
- ◆ Çanta, inşa, harita, defter, telsiz, takas ve sigorta panosu zamanı durdurmaz; çantaya bakmak bir risktir. Okurken bir avcı altı kareye yaklaşırsa harita ve defter kendiliğinden iner. Öteki ekranlar zamanı durdurur.
- ◆ Kenarın altında süren liste alt kenarda noktalanarak solar, sonuna gelince solma kalkar.
- ◆ Kendiliğinden açılan sayfa (yetenek, not, uyanma) ortalık üç saniye sakinleşmeden gelmez ve bir an uyur; dövüşen parmak bir şeye yanlışlıkla basmaz. Telefonda işi değişen düğme de yarım saniye uyur.
- Ana menünün arkasında oyun canlı çalışsın: gece, yağmur, uzakta parlayan gözler. ◆ Görünen yer itfaiyenin gerçek avlusudur; yazının olduğu yan karartılır. ◆ Ateş, insanlar ve tabela yazının boş bıraktığı yerdedir: geniş ekranda sağda, dik telefonda altta.
- ◆ İlk ziyarette “Oyna” düğmesi Hikâye modunu Normal zorlukta hemen başlatır, araya seçim ekranı girmez. Kayıt varsa aynı düğme “Devam et” olur, günü ve yeri söyler.
- ◆ Düğmenin altında tek satır durur: “13 yaş ve üstü. Korku, stilize şiddet, az kan, yanıp sönen ışık.” Bu, yapımcının kendi sözüdür; yaş derecelendirme kurumlarının işareti kullanılmaz.
- Sekme gizlenince oyun kendiliğinden dursun.
- ◆ İlk yardım işareti çantada, revirde ve hastanede yeşil üstünde beyaz artıdır. Beyaz üstünde kırmızı haç uluslararası sözleşme ve 7598 sayılı Kanun ile korunur, hiçbir yerde çizilmez.
- ◆ Dünyadaki yazılar ayakta duran kimsenin, oyuncunun, yapı taslağının ve birbirinin üstüne gelmez. Dokunmatikte tuş yazısının yeri doluysa yazı çizilmez, düğme aynısını söyler.
- ◆ Yatay telefonda oyuncu, başparmakların, yuvaların ve haber satırının bıraktığı boşluğun ortasında durur. Kenardaki işaretler yazıların ve düğmelerin üstüne gelmez. Altında görülen bir zombi duran düğme solar.
- ◆ Yerden alınan eşyanın adı resminin ve sayısının yanında yazar.
- ◆ Kooperatif kasasının pusulası, kasa açılana kadar defterin Kâğıtlar sayfasında yeri ve bulunan rakamlarla durur.
- ◆ İlk gün telefonun yuvarlak düğmelerinin altında adları yazar. Düğme yalnız dairesi ve 5 piksellik kenarıyla basılır.
- ◆ Dik telefonda çanta, kutu, tezgâh ve inşa sayfası altta durur, kapatma düğmesi en alttadır.

### Dil

- Oyun Türkçe ve İngilizce olsun (`src/i18n/tr.ts`, `src/i18n/en.ts`). Dili tarayıcıdan al, ayarlardan değiştir. Sayfanın `lang` değeri de değişsin. ◆ Metinler konularına göre `src/i18n/tr/` ve `src/i18n/en/` klasörlerindeki dosyalara bölünür, bu iki dosya onları toplar. Eksik anahtarı derleyici söyler.
- Piksel yazı tipi şu harfleri eksiksiz çizsin: ç ğ ı i ö ş ü Ç Ğ I İ Ö Ş Ü.
- Türkçe metni büyütürken `toLocaleUpperCase('tr')` kullan. Yoksa “i” harfi “I” olur.
- ◆ Kişi ve bölge adına ek getirilmez; cümle, ad yalın kalacak biçimde kurulur.
- Yazı tipini koddan üret ya da SIL OFL lisanslı bir piksel yazı tipini lisansıyla birlikte depoya koy. ◆ Koddan üretilir: tuvaldeki harfler de menülerin yazı tipi de `src/render/glyphs.ts` dosyasından çıkar.

### Ses

- Bütün sesleri WebAudio ile koddan üret: adım, silah, kapı, yağmur, jeneratör, zombi, kalp atışı. Hazır ses dosyası ekleme. ◆ Sesler bir kez, ayrı bir iş parçacığında üretilir ve saklanır; menü bu sırada açıktır.
- Tarayıcılar sesi kendiliğinden başlatmaz. Sesi ilk tıklama ya da tuşla aç. ◆ Oyun kolunun ilk düğmesi de sesi açar; tarayıcı bunu saymazsa köşedeki bir satır neyin beklendiğini söyler.
- Ses yönlü olsun. Sağdaki zombi sağdan, duvarın arkasındaki boğuk duyulsun. ◆ Duvar sesin düzeyini yarıya indirir ve 1200 Hz üstünü keser. Hiçbir ses yalnız tek kulağa verilmez.
- ◆ Aynı anda en çok 48, telefonda 24 ses çalar. Yer kalmayınca önemi en düşük ses susar; çığlık hırıltının önündedir.
- ◆ Kovalayan bir zombi 6 saniyeden uzun süre sessiz kalmaz. En yakın 24 zombi tek tek, gerisi ortak bir uğultu olarak duyulur.
- Müzik dört katmandan oluşsun: sakin, gergin, zirve, şafak. Katmanları yönetmenin evresi açıp kapatır. ◆ Gece boyunca en az gergin, dalga sürerken zirve katmanı açıktır. Ana menünün kendi ezgisi vardır.
- Sessizliği de kullan. Sürü gelmeden 4 saniye önce cırcır böcekleri sussun.
- ◆ Uyarı sesleri telefonun hoparlöründe de duyulur: 500 Hz altı kesilince en çok 7 desibel yitirirler. Kalp atışı 12 desibele kadar yitirebilir.
- ◆ Hiçbir ses birden kesilmez; döngü olmayan her ses sönerek biter.

### Erişilebilirlik

- Bütün tuşlar değişebilsin. Basılı tutma yerine aç-kapat seçilebilsin.
- Yazı boyutu üç adımda büyüsün. En küçük yazı 14 CSS pikselinden küçük olmasın. ◆ Menülerde piksel yazı yerine cihazın düz yazı tipi seçilebilir. Oyunun göstergesi de aynı üç adımda büyür; büyük, küçüğün iki katına kadar çıkar, pencereye sığmazsa kısılır.
- Hiçbir bilgi yalnız renkle ya da yalnız sesle verilmesin. Renge simge, sese yönlü altyazı eşlik etsin: “çığlık, sağda”. ◆ Altyazının üç kademesi vardır: Kapalı, Tehlike ve Hepsi. Oyun Tehlike ile başlar, yalnız oyuncuyu ilgilendiren tehlikenin sesi yazılır. Tehlikeli sesler ötekilerin önüne geçer, ekranda en çok iki satır durur.
- Ekran sarsıntısı, parlama, titreşim ve kan ayrı ayrı kapansın. Tam ekran parlama saniyede 3’ten az olsun. ◆ Atış, patlama, şimşek ve arızalı lamba tek sayaca bağlıdır; sınırı aşan ışık parlamaz, yumuşak yanar. Titreşim ayarı yalnız titreyebilen cihazda görünür.
- Oyun hızı yüzde 70 ile 100 arasında, nişan yardımı üç kademede ayarlansın. ◆ Kademeler: kapalı, az, çok.
- ◆ Zorluk ve alınan hasar (yüzde 50 ile 100 arası, onar onar) süren oyunda da ayarlardan değişir, hiçbir başarımı kapatmaz. Tek Can ve Günün Tohumu’nda kapalıdır, nedeni yazar.
- ◆ Gece aydınlığı dört kademedir: yüzde 0, 12, 25 ve 40. Bilgisayarda kapalı, telefonda ilk kademede başlar. Yalnız görüntü değişir; ışığın kuralı ve zombinin görüşü aynı kalır.
- ◆ Gürültü halkası kapatılabilir. Görüntü kalitesi otomatik, yüksek, orta ya da düşük seçilir.
- Genel, etki, müzik ve arayüz sesinin düzeyi ayrı olsun.
- Dokunmatik düğmeler en az 44 × 44 CSS pikseli olsun. Sol elini kullananlar için yerleri değişsin.
- Cihazda “hareketi azalt” açıksa sarsıntı ve geçişler kapalı başlasın (`prefers-reduced-motion`). ◆ Parlama da kapalı başlar.
- Bütün ayarlar saklansın. ◆ Ayarlar kayıt yuvalarından ayrıdır, dosyaya alınan kayda girmez.
- ◆ Altyazı satırı sesin kaynağını izler: ses sürdükçe yenilenir, oku kaynağın şimdiki yönünü gösterir, yeni bir şey söylemeyen kaynak seyrekleşir. "Duvarın arkasında" yalnız çok yakındaki ses için yazılır.

## 11. Teknik mimari, performans, kayıt, test

### Teknoloji

TypeScript (`strict`), Vite, Canvas 2D ve WebAudio. Oyunun çalışması için dışarıdan kitaplık ekleme. Geliştirme için Vitest, Playwright, ESLint ve Prettier kullan. Node sürümünü `.nvmrc` ile sabitle.

```text
  src/
    core/       döngü, tohumlu rastgelelik, kayıt
    data/       denge sayıları: zombiler, silahlar, tarifler, geceler, palet
    world/      harita üretimi, bölgeler
    sim/        oyuncu, zombiler, akış alanı, yönetmen, ısı, gürültü, üs, araç
◆               ayrıca hava, gün döngüsü ve olay hattı (ilk metin: world/ ve core/ içinde)
    render/     voksel, atlas, zemin, ışık, parçacık, oyun ekranı bilgileri
    audio/      ses üretimi, müzik katmanları
◆   input/      klavye, fare, oyun kolu, dokunmatik (ilk metin: core/ içinde)
    ui/         menüler, çanta, harita, defter
◆   app/        başlatma, ayarlar, kayıt yuvaları, kalite ayarı, sürüm yenileme
    i18n/       tr.ts, en.ts
  tools/        bot benzetimi, ekran görüntüsü
  tests/        birim ve uçtan uca testler
  docs/         KARARLAR.md, hedef-gorunum.png, ekran görüntüleri
◆               ayrıca ARCHITECTURE.md
```

### Kod kuralları

- `sim/` ve `world/` çizimi ve sayfayı bilmesin. Aynı kod Node içinde ekransız da çalışsın, bot testi buna dayanır.
- Benzetim saniyede 60 sabit adımla yürüsün, çizim ara değerle akıcı görünsün. Sekme geri gelince en çok 5 adım telafi et.
- Rastgelelik tek tohumlu üreticiden gelsin. `sim/` ve `world/` içinde `Math.random` kullanımını ESLint ile yasakla. ◆ Aynı tohumdan dört ayrı akış çıkar: yapay zekâ, ganimet, dalga, hikâye. Birinin sırası ötekini bozmaz.
- ◆ `Date` ile `Math.sin`, `Math.pow` gibi son basamağı tarayıcıya göre değişen işlevler ve kare dışındaki üsler (`**`) de orada yasaktır, yerlerine `src/core/dmath.ts` kullanılır. Günün Tohumu herkese aynı kasabayı böyle verir.
- Zombi, mermi ve parçacıkları `Float32Array` havuzlarında tut. Oyun döngüsünde yeni nesne yaratma.
- Sistemler birbirini doğrudan çağırmasın, olay hattıyla konuşsun: gürültü, hasar, ölüm, yapı değişti.
- 400 satırı geçen dosyayı böl. ◆ ESLint denetler, boş ve yorum satırlarını saymaz.
- ◆ Araçlar Node ile doğrudan çalışır ve Node yalnız tipleri siler; bu yüzden `enum`, `namespace` ve kurucuda alan tanımı kullanılmaz.

### Performans bütçesi

| Ölçü | Masaüstü | Telefon |
| --- | --- | --- |
| Etkin zombi | 300 | 120 |
| Kare hızı | 60 | En az 30 |
| Ortanca kare süresi | 8 ms altı | 25 ms altı |
| Açılıştan oynamaya | 3 saniye | 6 saniye |
| Bellek | 400 MB altı | 250 MB altı |
| JavaScript (gzip) | 500 KB altı | 500 KB altı |

- Telefonu Chrome’da işlemciyi 4 kat yavaşlatarak sına, gerçek telefonda da dene.
- Kare süresi 2 saniye boyunca bütçeyi aşarsa kaliteyi sırayla düşür: parçacık, gölge, ışık çözünürlüğü. ◆ Zombi sayısına ve kurallara hiç dokunma (ilk metin: zombi sayısına en son dokun).
- ◆ Kalite iki basamak iner. Çizim 20 saniye boyunca rahatsa bir basamak geri çıkar, bir oyunda en çok iki kez.
- Atlasları yükleme ekranında parça parça pişir. Tek seferde 12 ms’den uzun süren iş olmasın.

### Kayıt

- Üç kayıt yuvası olsun. Oyun her şafakta kendiliğinden, üsteyken elle de kaydetsin. Kayıtlar IndexedDB’de, ayarlar `localStorage` içinde dursun. ◆ Son gece başlarken de kendiliğinden kaydeder. Elle kayıt duraklatma ekranındadır; üssün dışında ve son gecede düğme kapalıdır ve nedeni yazar. Son gece ölen, gecenin başına döner.
- Her kayıtta sürüm numarası olsun. Eski kaydı yeni sürüme çeviren işlevi ve testini yaz. ◆ Kayıt, kasabanın hangi sürümle kurulduğunu da tutar; eski oyun kendi kasabasında sürer.
- Son iki kaydı yedekle. Bozuk kayıt oyunu çökertmesin, yedeği açsın. ◆ Kaydın sonunda bir denetim toplamı vardır; tek baytı değişen kayıt açılmaz. Yedek açılınca oyuncuya söylenir.
- Kayıt dosya olarak dışarı alınıp geri yüklenebilsin. Yüklenen dosyayı kullanmadan önce doğrula. ◆ Daha yeni bir sürümün dosyası açılmaz, nedeni söylenir.
- Tarayıcı kayıt tutmaya izin vermiyorsa oyun yine çalışsın ve bunu oyuncuya söylesin.
- ◆ **Askı kaydı:** oyun 10 saniyede bir ve sekme gizlenirken o anki durumu yazar, dönünce kaldığı yerden açar. Tek Can ve Günün Tohumu’nda da çalışır. Oyuncunun seçtiği bir kayıt değildir, oyun bitince silinir; ölüyken yazılmaz. “Devam et” ve albüm bu anın gününü ve yerini söyler, dosyaya da bu an yazılır.
- ◆ Askı kaydı sayfa kapanırken `localStorage` içine de yazılır; Safari kapanırken IndexedDB’ye yazmayı kaybediyor. İki kopyadan yeni olan açılır.
- ◆ Bir oyun aynı anda yalnız bir sekmede sürer: onu son açan sekme alır, öteki menüye döner ve nedenini söyler. Geliştirici adresiyle açılan oyunun kendi yedek yuvası vardır, üç yuvaya dokunmaz.
- ◆ Depolama adları `zifiri` ile başlar ve `localStorage.clear()` hiç çağrılmaz; aynı adresteki başka sayfalar bu alanı paylaşır.
- ◆ İlk kayıttan sonra tarayıcıdan kalıcı depolama istenir. Safari yedi gün uğranmayan sitenin kayıtlarını siler; oyun bunu Safari’de söyler ve kaydı dosyaya almayı önerir.

### Testler

- **Birim:** rastgelelik, hasar, çanta, tarifler, akış alanı, ışık kuralı, yönetmenin evreleri, kayıt çevirme, iki dil dosyasının aynı anahtarları taşıması.
- **Tekrar:** kaydedilmiş 60 saniyelik girdi, aynı tohumla her zaman aynı sonucu versin.
- **Bot:** `npm run sim -- --days 10 --runs 200 --difficulty normal` geceleri ekransız oynasın ve her gecenin hayatta kalma oranını yazsın. Gündüzü oynatması gerekmez: bot geceye 7. bölümdeki donanımla girer. ◆ Tabloda artık her gecenin satırı vardır (ilk metin: tabloda olmayan gecede bir önceki satırı kullanır).
- ◆ Bot oyunun gerçek kurallarıyla oynar. `--skill novice|average|expert` beceriyi, `--light timed|on|off|torch` ışık alışkanlığını seçer: zamanında yakan, hep açık bırakan, hiç yakmayan, yalnız ateşle savunan.
- **Duman:** Playwright oyunu açsın, 60 saniye oynasın, konsolda hata olmadığını görsün. Gündüz, gece, iç mekân ve çanta için ekran görüntüsü alsın; dikey telefon boyutunda yinelesin. ◆ Aynı testler WebKit ile de koşar. Firefox’la yalnız GitHub’daki denetim koşar. Kaldığı yerden sürme, paylaşım kartı, internetsiz açılış, gelmeyen dosya, iki sekme, “Yenile” düğmesi, çizimin hızı ve her tarayıcıda aynı yüz kasaba da sınanır.
- **Geliştirici adresi:** `?seed=1234&day=5&debug=1` kare süresini, zombi sayısını, ısıyı, gerilimi ve akış oklarını göstersin. ◆ `hour=0..23` saati de seçer.

Ortalama bot şöyle oynasın: isabeti ışıkta yüzde 72, loşta 58, karanlıkta 42; tepki süresi 0,2 ile 0,6 saniye arası. Usta bot bundan yüzde 20 iyi, acemi bot yüzde 20 kötüdür. ◆ Projektörleri dalga uyarısından sonra ortalama bot 0,5 ile 2,5, usta bot 0,5 ile 1,2 saniyede yakar. Çevresi sarılınca takla atıp aradan çıkmayı acemi yüzde 20, ortalama yüzde 50, usta yüzde 90 olasılıkla akıl eder. Usta, savuruşunu bir vuruşun en çok zombiye değeceği yana çevirir ve kol boyunda üç zombi varsa iter; ötekiler baktıkları zombiye vurur. Köşeye takılan bot bir adım yana çekilir, ateşin ve asidin çevresinden dolaşır.

## 12. GitHub deposu ve yayın

### Depo

Depo adı `zifiri`, herkese açık. Konu etiketleri: `game`, `browser-game`, `typescript`, `canvas`, `pixel-art`, `zombie`, `survival`, `turkish`.

| Dosya | İçeriği |
| --- | --- |
| `README.md` | Türkçe tanıtım |
| `README.en.md` | İngilizcesi, iki dosya birbirine bağlantı verir |
| `LICENSE` | MIT. Çizim ve sesler de koddan çıktığı için aynı lisanstadır |
| `CHANGELOG.md` | Her sürümde ne değişti |
| `CONTRIBUTING.md` | Kurulum, dal düzeni, testler |
| `.github/ISSUE_TEMPLATE/` | Hata ve öneri formları |
| `.github/pull_request_template.md` | Kısa kontrol listesi |
| `.github/workflows/ci.yml` | Her değişiklikte denetim |
| `.github/workflows/deploy.yml` | `main` dalını yayınlar |

- README’nin ilk ekranında üç şey olsun: oyundan 6 ile 10 saniyelik bir GIF (8 MB altı), tek cümlelik tanıtım, “Hemen oyna” bağlantısı.
- README’nin devamı: özellikler, kontroller, bilgisayarda çalıştırma, klasör düzeni, katkı, lisans. ◆ Kurgu ve yaş notu da eklenir: kasaba, kişiler ve kurumlar uydurmadır.
- 1280 × 640 piksellik sosyal önizleme görseli hazırla.
- Her fazın sonunda `v0.1.0`, `v0.2.0` diye etiket at. Sonunda `v1.0.0` ve sürüm notu çıkar.

### Yayın

Depoda bir kez Settings → Pages → Source → GitHub Actions seçilmesi gerekir. Bu adımı ben yaparım, Faz 0 sonunda bana hatırlat.

`deploy.yml` şu yapıda olsun. Kullanmadan önce eylem sürümlerinin güncel olduğunu denetle:

```yaml
name: deploy
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version-file: .nvmrc # ◆ ilk metin: node-version: lts/*
          cache: npm
      - run: npm ci
      - run: npm test
      - run: npm run build -- --base=/${{ github.event.repository.name }}/
      - uses: actions/configure-pages@v6
      - uses: actions/upload-pages-artifact@v5
        with:
          path: ./dist
      - id: deployment
        uses: actions/deploy-pages@v5
```

- `base` depo adından gelir. Depo adı değişse de oyun açılır.
- `ci.yml` her PR’da şunları çalıştırır: kod denetimi, tip denetimi, birim testleri, derleme, Playwright duman testi. ◆ Derlenen oyunun boyutu da denetlenir (`node tools/size.ts`).
- Yayınlanan klasör 5 MB’ı geçmesin.
- Oyun ilk açılıştan sonra internetsiz de açılsın ve telefona uygulama gibi eklenebilsin. Yeni sürüm gelince “Yenile” düğmesi çıksın. ◆ Yeni sürüm ancak düğmeye basılınca açılır, süren oyunun altından değişmez. Düğme ana menüde, duraklatma sayfasında ve defterin ilk sayfasında çıkar; oyun sürüyorsa önce kaydeder.
- ◆ Oyunun dosyalarından biri gelmezse sayfa onu bir kez, tarayıcının belleğini atlayarak yeniden ister. Yine gelmezse iki dilde ne yapılacağını söyler ve yeniden deneme düğmesi verir; bunu ana betikten ayrı küçük bir betik yapar (`public/boot.js`).
- Reklam, çerez ve izleme kodu olmasın. Oyun kendi adresinden başka hiçbir yere istek atmasın; bunu Playwright testi denetlesin. ◆ Sayfanın güvenlik kuralı (`Content-Security-Policy`) da başka adrese isteği engeller.

## 13. Fazlar, kabul ölçütleri, ilk adım

Her fazın sonunda testleri çalıştır, ekran görüntüsü al, ölçütleri tek tek işaretle, sonra sürüm etiketi at.

### Faz 0. Depo ve yayın hattı

**Yap:** proje iskeleti, kod denetimi, ilk test, `ci.yml`, `deploy.yml`, oyunun adını gösteren açılış ekranı.

**Kabul:**

- [x] `npm ci && npm test && npm run build` hatasız biter.
- [x] Pages ayarı yapıldıktan sonra yayın bağlantısı açılır.

### Faz 1. Görüntü ve hareket

**Yap:** voksel ve atlas hattı, hedef görüntüdeki modeller, zemin, ışık katmanı, gün döngüsü, kamera, oyuncu, itfaiye ile bakkalın bulunduğu bir deneme sokağı, dokunmatik ve oyun kolu.

**Kabul:**

- [ ] Gece ekran görüntüsünü `docs/hedef-gorunum.png` ile yan yana koy, farkları yaz ve gider.
- [ ] 300 zombi modeli ve 3 projektör çizilirken ortanca kare süresi 8 ms altında kalır.
- [ ] Kamera dönerken dikiş, titreme ve koyu çizgi görünmez.

### Faz 2. Dövüş ve ilk gece

**Yap:** Aylak, Koşucu, Sürüngen, görüş, gürültü, ısı haritası, akış alanı, levye, tabanca, pompalı, can, kanama, oyun ekranı bilgileri, ölüm ekranı.

**Kabul:**

- [ ] Hazır kurulmuş barikat ve projektörle ilk gece baştan sona oynanır.
- [ ] 100 zombi tek kapıya yığılınca iç içe geçmez ve takılmaz.
- [ ] Zombinin ışıktaki ve karanlıktaki hızını test doğrular.

### Faz 3. Yağma, üretim, inşa

**Yap:** aranabilir yerler, çanta, tarifler, tezgâh, bütün yapılar, güç sistemi, onarım, kayıt.

**Kabul:**

- [ ] İkinci bölümdeki “ilk 10 dakika” baştan sona oynanır.
- [ ] Boş çantayla başlayan bot bir günde barikat, meşale ve bandaj yapar.
- [ ] Sürü iki duvardan zayıf olanı seçer.
- [ ] Kaydet, sayfayı yenile, devam et: hiçbir şey kaybolmaz.

### Faz 4. Kasaba

**Yap:** harita üretimi, 11 bölge, girilebilir binalar, hava, kamyonet, bisiklet, harita ekranı.

**Kabul:**

- [ ] 100 ayrı tohumda her bölgeye yol vardır ve her binaya girilir.
- [ ] Kamyonetle haritayı baştan sona geçerken kare süresi bütçede kalır.

### Faz 5. Sürü

**Yap:** öbür zombiler, yönetmen, on gecenin dalgaları, Kızıl Gece uyarıları, Çoban.

**Kabul:**

- [ ] Dinlenme evresinde yeni grup gelmediğini test doğrular.
- [ ] Her gece `?day=` ile tek başına açılıp oynanır.
- [ ] Zombi ekranda ya da ışıkta doğmaz.

### Faz 6. İnsanlar ve hikâye

**Yap:** 6 kişi, moral, görevler, yetenekler, olaylar, notlar, 4 son, 5 mod.

**Kabul:**

- [ ] Dört sonun her birine ulaşan otomatik bir senaryo testi vardır.
- [ ] Günün Tohumu iki ayrı tarayıcıda aynı haritayı verir.

### Faz 7. Ses, arayüz, erişilebilirlik

**Yap:** 10. bölümün tamamı.

**Kabul:**

- [ ] Oyun yalnız klavye ve fareyle, yalnız oyun koluyla ve yalnız dokunmatikle ikinci güne kadar oynanır.
- [ ] Bütün ayarlar çalışır ve sayfa yenilenince korunur.
- [ ] İki dilde de eksik metin yoktur.

### Faz 8. Denge ve yayın

**Yap:** bot testiyle denge, performans ayarı, internetsiz açılış, başarımlar, README, GIF, `v1.0.0`.

**Kabul:** 200 koşuluk bot testi on geceyi üst üste şu oranlarda geçer. Oran tutmazsa önce gece bütçelerini, sonra ganimeti değiştir.

| Bot | Zorluk | Hedef |
| --- | --- | --- |
| Usta | Normal | Yüzde 80 ile 95 |
| Ortalama | Normal | Yüzde 50 ile 70 |
| Acemi | Normal | Yüzde 10 ile 25 |
| Ortalama, hiç ışık yakmadan | Normal | Yüzde 5 altı |
| ◆ Ortalama, yalnız ateşle | Normal | Yüzde 20 altı |
| ◆ Ortalama, ışığı hiç söndürmeden | Normal | Zamanında yakandan en az 10 puan düşük |
| Acemi | Kolay | Yüzde 75 üstü |

- [ ] ◆ 10. gecenin geçilme oranı 9. geceninkinden yüksek değildir.
- [ ] Performans tablosunun (bölüm 11) her satırı tutar.
- [ ] Yayındaki oyun masaüstünde ve telefonda son kez denenir, konsolda hata yoktur.

◆ Tutmayan bir hedef sessizce değiştirilmez, bana söylenir.

### Yapma

- Çok oyunculu mod, hesap, çevrim içi sıralama, reklam, satın alma ekleme.
- Dışarıdan görsel, ses, yazı tipi ya da kitaplık çağırma.
- Kapsamı sessizce küçültme. Bir şey yetişmeyecekse önce bana söyle.

### İlk adım

Bu metnin tamamını oku. Oyunu beş maddede özetle, çelişkili ya da eksik gördüğün yerleri yaz. Sonra Faz 0’ın planını çıkar ve başla.

## Yazarın kararını bekleyenler

◆ Bu bölüm ilk metinde yoktu. Aşağıdakilere yalnız yazar karar verebilir; karar verilene kadar bugünkü durum sürer.

1. ◆ **Kasabanın adı.** Karasis gerçek bir addır: Adana’nın Kozan ilçesinde Karasis Dağı ve Karasis Kalesi vardır. Yasal bir engel yoktur, ama Karadeniz’e yakın bir kasabada bilen oyuncuya yanlış yer duygusu verir. Öneri: araştırmada hiçbir yer kaydı çıkmayan “Sisyaka”. Ad `src/data/game.ts` dosyasında, iki README’de ve `index.html` içinde yazar.
2. ◆ **“Boru bombası” adı.** El yapımı bir patlayıcının adıdır, ilk metnin tablolarında geçer ve olduğu gibi kaldı. Öneri: kalabilir; daha yumuşak bir ad istenirse “Havai fişek” aynı tarif, hasar ve sesle yerine geçer.
3. ◆ **“Tüccar” adı.** İlk metin “Tüccar” der, oyunun metinleri “Çerçi”: köy köy gezip ufak tefek satan kişinin adı budur. Öneri: Çerçi kalsın; istenmezse yalnız metinler değişir.
4. ◆ **Başlığın marka durumu.** “Zifir” ve “zifiri” için marka sicili aranmadı, sicil yalnız elle sorgulanıyor. Öneri: ücretli bir mağazaya çıkmadan önce turkpatent.gov.tr adresinde 9, 28 ve 41. sınıflara bakılsın. GitHub Pages yayını bunu beklemez.
5. ◆ **Oyun platformu kanunu.** 7578 sayılı Kanun bir “oyun platformu” tanımı getirdi. Kişisel bir GitHub sayfasının bu tanıma girip girmediği belirsizdir ve uygulama yönetmeliği araştırmada bulunamadı. Öneri: yönetmelik çıkınca ve her durumda mağazaya çıkmadan önce yeniden bakılsın.
6. ◆ **Süre sıkışırsa bırakılacaklar.** Önerilen sıra: bisiklet, av ve balık, pala, şifreli kasa, sokak köpeği, çerçi. Işık, gürültü, şalter, Çoban ve on gecelik yapı bu listeye girmez. Hepsinin kodu bugün depodadır; karar yalnız bir şey çıkarılacaksa gerekir.
7. ◆ **Gerçek cihaz ve insan denemesi.** Belgelerde gerçek bir iPhone ya da Android telefonla yapılmış denemenin kaydı yoktur; telefonlar tarayıcıda taklit edildi. Firefox’la yalnız GitHub’daki denetim oynar. Oyunu oynayan ve sesleri dinleyen bir insanın notu da yoktur. Öneri: Faz 8’in son denemesi bir iPhone ve bir Android telefonda yapılsın, ezgileri de yöreyi bilen biri dinlesin.
