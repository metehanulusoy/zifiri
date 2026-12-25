# Kararlar

Yapım metninde yazmayan ya da araştırmada tutmadığı görülen konularda verilen kararlar. Her satır tek karardır; parantezdeki sayı metnin
bölümüdür. Sayıların tamamı `src/data/` içindedir.

## Işık ve gürültü

- (5) Işığın bedeli **parıltı** ile ödenir: boş avluda yanan ışık bir sonraki dalgayı saniye saniye büyütür, sürü kapıdayken ışık bedavadır. Metindeki "en çok %10" kuralında bütün ışıkları yakmak her zaman doğru cevaptı; gecenin ortalamasını alan ilk denememizde de her zaman yakan ile zamanında yakan aynı sonucu alıyordu.
- (5) Otomatik şalter Kolay'da açık gelir: ışığı uyarıdan 3 saniye sonra yakar, avlu boşaldıktan 4 saniye sonra söndürür. Usta oyuncunun eli ondan hızlıdır.
- (5) Üssün 640 piksel çevresindeki ışık yalnız parıltıya, daha uzaktaki ışık yalnız ısıya yazılır; aynı lambanın bedeli iki kez alınmaz. Evde yanan işaret fişeği de yalnız parıltı öder.
- (5) Projektör 1,2 saniyede tam parlar, 0,3 saniyede söner. Sürü kapıya dayandıktan sonra yakan geç kalır.
- (5) Karanlıkta kalmanın dalgaya indirimi yoktur ve ışık sürünün geliş yönünü değiştirmez; benzetimde ikisi de yeni bir tek doğru yol doğurdu.
- (5) Işık seviyesi `tepe * (1 - 0,85 * (uzaklık / menzil)^2)` ile hesaplanır, kaynaklar toplanır. Yalnız ateşin aydınlattığı yer, kaç ateş yanarsa yansın 0,45'i geçmez: ateş zombinin karanlıkta kazandığı hızı geri alır, yavaşlatmaz. Yavaşlatan ışık elektrikten ya da otuz saniyelik işaret fişeğinden gelir; yoksa bedeli az olan ateş jeneratörün yerini tutuyordu.
- (5) Hücrenin soğuması sabit değil, içindeki ısının 200'de biridir. Sabit soğumada mum, fener, meşale ve jeneratör hiç ısı bırakmıyordu.
- (5) Isı 100 olunca hücre 0'a iner ve 150 saniye ısı toplamaz; yoksa çağrılan grubu vurmak yeni grup çağırıyor. Çığırtkan 3. günden önce bu yolla da gelmez.
- (5) Isının çağırdığı grup 8–14 değil, 4 + 2 × bölge tehlikesi kadardır: itfaiyenin mahallesinde 4, laboratuvarda 14. Gürültünün bedeli bölgeyle büyür, ilk gün oyuncuyu evinin önünde öldürmez.
- (5) Çalar saat ve korna ısıya saniyede bir kez yazılır.
- (7) Nöbetçi ve taret karanlıktaki hedefi göremez: ışık 0,15'in altındaysa taret ateş etmez, nöbetçinin menzili 60 piksele iner. Taret kurulurken halkanın hiçbir lambanın yetişmediği yanı gri ve kesik çizilir; kör kalacağı, malzemesi harcanmadan görülür.
- (6) Uyuyan zombiye 1,5 saniye fener tutmak onu uyandırır.
- (6) Fener düğmesi basılı tutulunca ışık kısılır: 85 piksel aydınlatır, uyuyanı uyandırmaz, pili yarı hızda harcar. Yatan birinin yanından geçmenin tek yolu fenerini kapatıp körlemesine yürümek değildir.
- (4) Projektörlerin şalteri tek tuştadır (Q): jeneratörün 400 piksel çevresinde bütün projektörleri birden açar ya da kapatır. Hatlar V ile açılan panoda tek tek yönetilir; pano zamanı durdurmaz.
- (5) Sigorta panosunda sıradaki dalganın geldiği yandaki projektörün satırı "Bu yandan geliyorlar" der ve yanıp söner. Hangi düğmenin hangi yöne baktığını karanlıkta ezberden bilmek beceri değil, işkenceydi.
- (8) Jeneratörün yakıtı yüke bağlıdır: 10 güçte metindeki gibi gecede 3, boşta 0,9.

## Oyuncu

- (4) Eğilme C tuşundadır, Ctrl hiçbir işe varsayılan olarak bağlı değildir: Ctrl ile ileri yürümek tarayıcı sekmesini kapatır. İsteyen ayarlardan bağlayabilir.
- (4) Tuşlar konumlarına göre okunur; Türkçe Q ve F klavyede harfler ayarlarda doğru görünür.
- (4) Isırık enfeksiyonu 12 değil 8 artırır, 25'in üstünde dakikada 1 artar, altında 0,5 azalır. Metindeki sayılarla ortalama oyuncu 3. günde dönüşüyordu.
- (4) Uyku yatakta oyun saniyesi başına 0,67 dolar: 40 uyku, dört kat hızla 15 gerçek saniye. Zaman yalnız oyuncu uyurken ve çevresi sakinken dört kat akar.
- (4) Kanama 30 saniyede kendiliğinden durur.
- (4) Gündüz ölen oyuncu iki saat sonra uyanır. Gece ölünce kalan sürünün bütçesi 12 ile çarpılıp en zayıf duvarlara hasar olarak işlenir; ölüp geceyi atlamak bedava değildir.
- (4) En çok üç eski beden kalır ve haritada işaretlidir.
- (4) Oyuncu düşerken saat durur: gece de şafak da kimse ayakta değilken gelmez. Yoksa onuncu şafaktan iki saniye önce ölen, sonu olmayan bir oyunda uyanıyordu.
- (4) Bir yuvaya 10 malzeme sığar (yakıt ve kimyasal 5). 20'lik yığınla bir günün geliri çantayı doldurmuyordu.

## Dünya

- (2) Işık kuralı ilk dakikada öğretilir: ilk Aylak, garajın karanlık ucundadır. Zamanlar metindeki gibidir (gün 12 dakika, ilk gece 7.30'da).
- (6) İlk tabanca bakkalın tezgâhında kesindir. İlk antibiyotik çarşı eczanesinde, ikincisi okul revirinde kesindir.
- (6) Penceresiz odalardaki dolaplar boş çıkmaz ve bir eşya fazla verir.
- (6) Aranan dolabın sayfası, dolap boşalınca kendiliğinden kapanır; ortalama oyuncu günde 38 yer arar. Sandığın ve kamyonet kasasının sayfası açık kalır, onlara eşya da konur.
- (6) Oyuncuya 900 pikselden uzak bölgelerin zombileri yalnız sayı olarak tutulur; bölge her şafakta eksiğinin %60'ını geri alır.
- (2) İtfaiyenin garaj önü araç, bank ve molozdan boş tutulur; kamyonet onarılınca çıkacak yol hazırdır.
- (9) Şafakta panoda üç iş görünür, haritada bayrakla işaretlenir; her biri bir bölge ve kesin bir ödül söyler, akşama kadar geçerlidir.

## Zombiler ve geceler

- (7) Aylak 60 can ve 1 maliyet yerine 30 can ve 0,5 maliyettir. Toplam can aynı, kalabalık iki katıdır; ışıkta bir vuruş, karanlıkta iki vuruş eder.
- (7) Tükürükçü 150 pikselden atar, asidi en az 1 saniye havada kalır ve düşeceği yer halkayla görünür. Kaç tükürükçü olursa olsun havada en çok iki asit bulunur.
- (7) Tablodaki eksik geceler (2, 4, 7, 9) dolduruldu ve bütçeler gerçek oyunu oynayan botla ayarlandı; eski ve yeni değerler `docs/DENGE.md` içindedir. Metindeki sayılarla en zor gece final değil 9. geceydi.
- (13) Bot da yuvarlanır: köşeye sıkışınca usta on seferin dokuzunda, ortalama beşinde, acemi ikisinde aklına getirir. Yuvarlanmayan bot, oyuncunun elindeki kaçışı yok sayıyor ve geceleri olduğundan zor gösteriyordu.
- (7) Aylağın bütçedeki ağırlığı 100'dür, öteki türler onun yanında seyrek gelir; yoksa ucuz türler sürüyü tek tipe çevirir.
- (7) Dev yalnız gecenin son dalgalarında ve bir dalgada en çok bir tane gelir: 6. ve 7. gecede 1, 8. gecede 2, 9. ve 10. gecede 3, sonra 4.
- (7) Üssün gündüz belirgin biçimde gürültülü bırakılan yanı, gecenin ilk iki dalgasının geldiği yan olur. Bot bunu sürüyü projektörün önüne çekmek için denedi, kazancı ölçüm payını aşmadı.
- (7) Alacakaranlıkta oyuncuya yakın bölgelerde yatanlar da uyanır; geç dönen, yolda sürüyle karşılaşır.
- (7) Bir gecede ilk kez görülen tür, o gecenin son dalgasında kesin vardır.
- (7) Sonsuz modda gece bütçesi 30.000'de durur; sahne o noktadan çok önce doludur.
- (7) Yakın dövüş vuruşu oyuncunun kendi duvarlarının üstünden geçer. Mermi de kendi duvarlarından, pencereden ve açık kapıdan geçer.
- (7) Çoban, canı dörtte üçe, yarıya ve dörtte bire inince kükrer ve üssün sigortasını attırır. Kükremeyi yalnız 48 piksel yakınına düşen bomba, molotof ya da işaret fişeği keser; ışığın yarıçapı eklenince fişek 187 pikselden kesiyordu ve kükreme hiç duyulmuyordu.
- (7) Son dalga temizlenip çevre durulunca oyuncu yatağa girebilir; zaman yalnız o uyurken hızlanır. Gecenin son 30 saniyesinde gökyüzü ağarır.
- (7) Şafakta kalan sürü dağılır, en yakın bölgenin uyuyanlarına katılır.
- (7) Gece üste olmayan oyuncu için de sürü üsse gider; dalgaların bir kısmı onun izini sürer. 10. gece hedef oyuncudur.
- (7) İz, oyuncunun kendini son ele verdiği yerdir (yüksek ses, açıkta ışık, attığı bir şey). Avcılar onun yerini her an bilseydi ışığı söndürüp saklanmanın bir anlamı kalmazdı.
- (7) Silahlar tablodaki hızla ateş eder: saniyenin altmışta birine yuvarlanan beklemenin artığı sonraki atışa sayılır. Yoksa makineli tüfek saniyede 11 yerine 10 mermi atıyordu.
- (11) Özel modun kalabalık ayarı gündüzün bölgelerini de çoğaltır, yalnız dalgaları değil.
- (10) “Aldığın hasar” ayarı her tür hasarı azaltır, düşmeyi ve yangını da. Enfeksiyonu 100 olan oyuncu yine dönüşür.
- (3) Zırhlı, resmî bir üniforma değil hurda demirden zırh ve kaynakçı maskesi taşır.

## Üretim ve üs

- (8) Üs, "burası üssüm" denen yatağın çevresindeki 384 pikselliktir. Bina değiştirmek günde bir kez, gündüz yapılır.
- (8) Sandık, kamp ateşi, meşale ayağı, mızrak, yay, çalar saat, silah feneri ve büyük şarjör için tarif eklendi; metinde adları geçiyor, kaynakları yoktu.
- (8) Dikenli tel 4 değil 2 metal, 40 çivi 2 değil 1 metaldir; balta 45 yerine 48 vurur ve bir Koşar'ı tek vuruşta indirir.
- (8) Duvar, sınırın her karesine ayrı konur: üç karelik garaj kapısı üç parça ister. Araya kapı konabilir ya da dar bir geçit bırakılabilir, bir parça düşünce garajın tamamı açılmaz. Bedel buna göre hesaplandı: itfaiyenin dokuz parçası çelik olana dek tablodaki bütün yapılarla 262 metal ve 77 parça tutar, on günün geliri 450 metal ve 90 parçadır.
- (8) 16 tabanca mermisi 1 metal ve 1 kimyasaldır (metinde 10); 4 fişekle aynı hasarı verir.
- (8) Günlük metal geliri 28 değil 45, kimyasal 3 değil 5, odun 60 değil 50'dir. Metindeki gelir, metindeki donanıma yetmiyordu.
- (9) Zombi puanı kimin öldürdüğüne bakmaz: tuzakla ve taretle savunan oyuncu da seviye atlar.
- (9) İlk günün on iki dersi birlikte tek seviye eder, hikâyenin her adımı 80 puandır. Dersler adım kadar puan verince ilk dövüşün ortasında yetenek kartı açılıyordu.

## Kayıt

- (11) Şafak ve elle kaydın yanında bir **askı kaydı** vardır: oyun 10 saniyede bir ve sekme gizlenirken durumu yazar, dönünce kaldığı yerden açar. Tek Can ve Günün Tohumu'nda da çalışır.
- (11) Askı kaydı IndexedDB'nin yanında localStorage'a da yazılır; Safari kapanırken IndexedDB'ye yazmayı kaybediyor.
- (11) Sekme kapanırken "Emin misin?" sorulmaz: askı kaydı o anı zaten tutar, soru yalnız araya girerdi.
- (11) Tek Can ve Günün Tohumu son darbeyle kapanır, iki saniye sonra kararan ekranla değil; düşerken menüye kaçmak bir can daha vermez.
- (11) Son gecede elle kayıt yoktur: ölen oyuncu gecenin başına döner, o kayıt en yenisi kalmalıdır.
- (11) Oyunun kendiliğinden yazdığı kayıt tutmazsa oyun bunu söyler; kimse sormadığı için kimse bakmaz.

## Telefon ve duraklatma

- (4) Geri hareketi açık sayfayı kapatır, sayfa yoksa duraklatır. Duraklatma ekranındaki ikinci geri siteden çıkarır; oyuncuyu sayfaya hapsetmek istemedik.
- (11) Android'de oyun tam ekran başlar. iPad'de önerilmez: parmağı aşağı çekmek Safari'nin tam ekranını bitirir, sol çubuk da tam bunu yapar. Gerçek cihazda denenmedi.
- (10) Telefon çevrilince oyun durur, çünkü başparmakların yeri değişir. Oyun sürerken ekranın kararması engellenir.
- (11) Tarayıcının hızlandırıcısı kapalıysa bu ayrıca yoklanmaz: çizim süresini ölçen denetçi iki saniyede bir kaliteyi bir kademe düşürür, sonuç aynıdır.
- (10) Duraklatmadan dönerken 3, 2, 1 yalnız 260 piksel içinde kovalayan biri varsa sayılır. Her dönüşte saymak, haritaya bakıp çıkanı bekletirdi.

## Görüntü, ad ve haklar

- (3) Işık katmanı tarayıcının `multiply` karışımı yerine yazılımla, piksel başına ve 4 x 4 titretmeyle hesaplanır; geçişler bulanık değil piksellidir ve duvarlar kendi önlerindeki ışığı alır.
- (3) Projektörün resmi kuralından yumuşaktır: huninin ortası beyaza doymaz, kenarları kısılır, 0,5 sınırında ise gözle görülür bir basamak kalır. Oyuncu zombinin nerede yavaşladığını yerdeki ışıktan okur; resim kuralla birebir aynı parlaklıkta çizilince sınır, taşan ışığın içinde kayboluyordu.
- (3) Nesneler y sırasıyla değil piksel başına yükseklikle örtüşür; aynı sonucu sıralama hatası olmadan verir.
- (3) Düşen zombinin gözü söner. Yerdeki gözler de parlayınca oyuncu ölüyle diriyi ayıramıyor, mermisini yatana harcıyordu.
- (3) Gecenin görünen parlaklığı ayarda dört kademedir ve yalnız görüntüyü değiştirir, ışık kuralı aynı kalır. Telefon bir kademe açık başlar, çünkü çoğu kez aydınlıkta oynanır.
- (9) Ölenlerin adı itfaiyenin duvarlarına tebeşirle yazılır; defterdeki satırın oyundaki karşılığıdır.
- (10) İlk yardım işareti yeşil üstünde beyaz artıdır. Beyaz üstünde kırmızı haç uluslararası sözleşme ve 7598 sayılı Kanun ile korunur.
- (2) Oyunda bayrak, devlet büyüğü, kurum ve marka adı, dinî metin yoktur; İTFAİYE, HASTANE, OKUL gibi düz sözcükler vardır.
- (1) Alt başlık: **Son Şalter**. "Zifir" adında birkaç küçük oyun var, alt başlık karışmayı önler.
- (10) Yankı iki tanedir, ev içi ve vadi; ikisi de tarayıcının kendi evrişim düğümüyle (ConvolverNode) yapılır, izlerini oyun açılışta hesaplar. Telefonlar için önerilen daha ucuz gecikme zinciri denenmedi: hız ölçümleri ses açıkken yapılıyor ve bütçenin içinde kalıyor. Gerçek bir telefonda dinlenmedi.
- (10) Altyazının üç kademesi vardır: Kapalı, Tehlike, Hepsi. Oyun Tehlike ile başlar; kapı, adım ve kuş sesi ekranı doldurmaz. Telefonda yalnız "çok yakın" yazısı kalır, uzaklık yazılmaz.
- (10) Yanıp sönen ışık saniyede üçten azdır. Ayarlardan bütün parlamalar ve sarsıntı ayrı ayrı kapanır.
- (10) Başlık resminin yazı tarafı karartılır; arkada itfaiyenin gerçek avlusu, oyunun kendi çizim motoruyla canlı durur.
