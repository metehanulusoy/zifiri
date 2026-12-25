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
- (5) Isının çağırdığı grup çığlığın geldiği yandan gelir ve eksilmeden varır; toplandığı gizli yer çığlıktan önce seçilir. Çığlığı duyan oyuncu hangi yana hazırlanacağını bilir.
- (5) Sigorta atıkken Q hiçbir lambayı açıp kapatmaz, ne yapılacağını söyler; otomatik şalter de sigortayı bekler. Yoksa karanlıkta körlemesine basılan Q, sigorta değişince lambaları sönük bırakırdı.
- (3) Ateşler resimde de toplanmaz, her noktada yalnız en güçlüsü sayılır; yoksa dört meşalenin arası projektör altı kadar parlak, yani olmadığı kadar güvenli görünür.

## Oyuncu

- (4) Eğilme C tuşundadır, Ctrl hiçbir işe varsayılan olarak bağlı değildir: Ctrl ile ileri yürümek tarayıcı sekmesini kapatır. İsteyen ayarlardan bağlayabilir.
- (4) Tuşlar konumlarına göre okunur; Türkçe Q ve F klavyede harfler ayarlarda doğru görünür.
- (4) Isırık enfeksiyonu 12 değil 8 artırır, 25'in üstünde dakikada 1 artar, altında 0,5 azalır. Metindeki sayılarla ortalama oyuncu 3. günde dönüşüyordu.
- (4) Uyku yatakta oyun saniyesi başına 0,67 dolar: 40 uyku, dört kat hızla 15 gerçek saniye. Zaman yalnız oyuncu uyurken ve çevresi sakinken dört kat akar.
- (4) Kanama 30 saniyede kendiliğinden durur.
- (4) Yeni oyunun ilk 90 saniyesinde ne vuruş ne kanama canı 40'ın altına indirir; can almayan vuruş ısırık da bırakmaz. Feneri uyuyan ilk zombiye tutup vurmayı bilmeyen oyuncu 43. saniyede ölüyordu.
- (4) Gündüz ölen oyuncu iki saat sonra uyanır. Gece ölünce kalan sürünün bütçesi 30 ile çarpılıp üssün duvar, kapı ve çitlerine hasar olarak işlenir, en zayıfından başlar. Dayanılan gece duvarlardan bütçe başına 10 ile 28 arası can götürür (bot, 56 gece); katsayı 12 iken ölüp geceyi atlamak kazanmaktan ucuzdu. Bunlardan biri ayakta kaldıkça lambaya, tele, jeneratöre ve tarete dokunulmaz, yoksa canı az olduğu için hep önce ışık giderdi. Yatak ve sandık hiç kırılmaz.
- (4) En çok üç eski beden kalır ve haritada işaretlidir. Dördüncü ölümde en eskisi çantasıyla kaybolur ama üstündeki akü, lastik ve numune gibi hikâye eşyaları yeni bedene geçer; onlar bir daha bulunmaz.
- (4) Oyuncu düşerken saat durur: gece de şafak da kimse ayakta değilken gelmez. Yoksa onuncu şafaktan iki saniye önce ölen, sonu olmayan bir oyunda uyanıyordu.
- (4) Bir yuvaya 10 malzeme sığar (yakıt ve kimyasal 5). 20'lik yığınla bir günün geliri çantayı doldurmuyordu.
- (4) Zombi sayısı sınırdayken ölen oyuncunun bedenine yer açmak için en uzaktaki zombi silinir, Çoban hariç; yoksa kalabalık bir gecede çanta bedensiz kalıp yok oluyordu.
- (9) Hamal sırtı yeteneğinin sekiz yuvası ölünce de kalır; yetenek çantaya değil oyuncuya aittir.
- (4) Arama ve onarım bir basışla başlar ve kendiliğinden sürer; yürümek ya da bir daha basmak bitirir. Tuşu basılı tutmak isteyen bunu ayarlardan seçer. Kısa basış, oyunun ilk sorusunda bile hiçbir şey söylemeden boşa gidiyordu.
- (8) Fare yokken duvar, oyuncunun önündeki 6 ile 44 piksel arasındaki deliğe oturur: açık olan kapalı olandan, tam karşıdaki yandakinden önce gelir, duvarın arkasına hiç geçmez. Sabit bir uzaklığa konunca pencerenin dibinde duran oyuncu onu kapatamıyordu.
- (8) Malzeme bitince yapı elden bırakılır; yoksa ateş düğmesi gelen zombiye vurmaz, kurulamayacak duvarı denerdi.
- (4) Oyun kolunun çubuğu yürürken 0,24'ün, nişan alırken 0,27'nin altında hiçbir şey yapmaz, 0,9'dan sonra sonuna kadar itilmiş sayılır: çubuğun üstünde dinlenen başparmak nişanı çevirmez, eskimiş çubuk da tam hıza ulaşır.
- (4) Kolda duraklatma ile çanta hiçbir zaman düğmesiz kalmaz, çünkü öteki sayfalara onlardan gidilir. Tuş bekleyen sayfa 8 saniye sonra, B ya da Esc ile ya da başka bir yere dokununca vazgeçer; yalnız kolla oynayan orada kilitli kalmaz.
- (10) Oyun kolunda sayfalar çanta düğmesiyle açılır, LB ve RB ile çevrilir; açık sayfanın altında komşularının adı yazar. Kolda her sayfaya yetecek düğme yoktur, hangi yanda ne olduğunu oyuncu denemeden görür.
- (10) Üstünde durulan düğme kaybolunca odak en yakın komşusuna geçer; yoksa klavyeyle ve kolla oynayan her işlemden sonra sayfanın başına dönerdi.
- (10) Zorluk ve aldığın hasar (yüzde 50 ile 100 arası, onar onar) süren oyunda da ayarlardan değişir, hiçbir başarımı kapatmaz; bir geceyi geçemeyen oyuncu baştan başlamak zorunda kalmaz. Tek Can'da ilk seçim bağlar, Günün Tohumu'nda herkes aynı oyunu oynar; ikisinde de bu ayarlar kapalıdır ve nedeni yazar.
- (4) Haritayı büyüten ve küçülten tuşlar, öteki tuşların tersine, yere değil yazılan işarete bakar (+ ya da =, - ya da _), çünkü bu işaretler her klavyede başka yerdedir. Ctrl ya da Cmd ile basılınca tarayıcıya kalır.
- (4) Ölüm yaprağı son 8 saniyeyi en çok üç halkada anlatır: ne duyuldu ya da görüldü, kaç zombi geldi, vuran ışıkta mı karanlıkta mı duruyordu. Kalabalığı çeken bir hata varsa öğüt onun içindir; oyuncu öldüren zombiyi değil, onu çağıran hatayı düzeltebilir.
- (4) E, oyuncunun baktığı şeyi önce sunar, sonra yakınlığa bakar; yandaki sandık, bakılan dolabın yerine açılmaz. Duvarın öbür yüzündeki kapı hiç sunulmaz.
- (4) İmleç bir zombinin gövdesinin üstündeyse atış onadır, arkasındaki yere değil; oyuncu yere değil zombiye nişan alır.
- (4) Sigorta düğmesi her zaman yanıt verir: açılacak lamba yoksa nedenini söyler. Sessiz kalan düğme bozuk sanılıyordu.
- (4) Kamyonetin görevi aracın içindekini sayar (akü, lastik, üç yakıt) ve çalışmaya hazır olunca kapısı yalnız sürücüye açılır; yakıt dökmek her yanından olur.

## Dünya

- (2) Işık kuralı ilk dakikada öğretilir: ilk Aylak, garajın karanlık ucundadır. Zamanlar metindeki gibidir (gün 12 dakika, ilk gece 7.30'da).
- (6) İlk tabanca bakkalda, kasanın altında kesindir. İlk antibiyotik çarşı eczanesinde, ikincisi okul revirinde kesindir.
- (6) Penceresiz odalardaki dolaplar boş çıkmaz ve bir eşya fazla verir.
- (6) Aranan dolabın sayfası, dolap boşalınca kendiliğinden kapanır; ortalama oyuncu günde 38 yer arar. Sandığın ve kamyonet kasasının sayfası açık kalır, onlara eşya da konur.
- (6) Oyuncuya 900 pikselden uzak bölgelerin zombileri yalnız sayı olarak tutulur; bölge her şafakta eksiğinin %60'ını geri alır.
- (2) İtfaiyenin garaj önü araç, bank ve molozdan boş tutulur; kamyonet onarılınca çıkacak yol hazırdır.
- (9) Şafakta panoda üç iş görünür, haritada bayrakla işaretlenir; her biri bir bölge ve kesin bir ödül söyler, akşama kadar geçerlidir.
- (6) Hava yalnız tohumdan ve günün sayısından çekilir. Yetenek kartlarıyla aynı sayı dizisini kullanınca Günün Tohumu'nu oynayan iki kişi bir süre sonra farklı havalarda kalıyordu.
- (6) İlk kar 8. gün kesin yağar ve bütün gün sürer, çünkü telsiz de Çoban'ın hikâyesi de bunu söyler. Sonsuz modda kar şansa kalır; telsiz orada kardan ancak yağdığında söz eder.
- (6) Çay fabrikasının bir laboratuvarı ve penceresiz bir oksidasyon odası vardır; bölge kimyasal vaat eder, duvardaki not da onu laboratuvarda aratır. Altı kimyasal, tohum ne olursa olsun oradaki bir dolaptadır. Oksidasyon odası öğlen bile zifiri karanlıktır.
- (6) Serender aranabilir, çoğunda yiyecek vardır: yörenin ambarı kapalı bir dekor olarak durmasın.
- (6) Ağaçların ya da enkazın arasında sıkışan kamyonet, sürücü birkaç saniye değişik yönlere bastıktan sonra en yakın boş yere kayar, duvarın öbür yanına geçmez. Oyunda tek kamyonet vardır, çıkamayacağı bir yerde kalmamalıdır.
- (6) Kırık vitrin tekerlek için açık bir deliktir: oradan giren kamyonet aynı yerden çıkar. Kepenk, altında biri ya da bir araç dururken inmez.
- (2) İpucunun başında, işi yapan tuş, koldaki düğme ya da ekrandaki düğmenin adı durur; hangisi, o an kullanılan cihaza bağlıdır. Aynı etiket defterde de yazar, çünkü ipucu bir kez çıkar. Dikkat çekmek için yanıp sönen düğme yoktur.
- (2) Barikat ipucunun süresi ancak kırık pencereye 10 metreden yakınken işler. Adım karşı kaldırımdaki bakkalda açılır, ipucu yolda çıkınca pencerenin önünde söyleyecek söz kalmıyordu.
- (2) Hedef görüntüye girince küçük bir yıldız onun üstünde asılı durur, “Dışarı çık” adımında kapının üstünde. Yalnız kenardaki yıldızla yetinen oyuncu, yanına vardığı yerde neyi aradığını göremiyordu.
- (6) Şafakta her bölgenin üçte ikisi yeniden yatar, üssün çevresindekiler de. Herkes ayakta kalsaydı gündüz sessiz yürümenin bir anlamı olmazdı.
- (9) Santralin büyük şalteri türbinin yanındaki konsoldadır ve denenebilir: tek elin yetmediğini, “Kalmak” sonunun koşulları sağlanınca da onuncu sabahı söyler. Notların ve alt başlığın gösterdiği kol, dokunulamayan bir dekor olarak durmasın.
- (9) 10. günün olayı her zaman yardım kolisidir; çerçi o güne de düşebilince oyunların yarısında 7 ile 9. günler arasındaki ziyareti kayboluyordu. Çerçi dostu yeteneği onu, yetenek alındıktan sonraki ilk öğleden başlayarak her gün getirir.

## Zombiler ve geceler

- (7) Aylak 60 can ve 1 maliyet yerine 30 can ve 0,5 maliyettir. Toplam can aynı, kalabalık iki katıdır; ışıkta bir vuruş, karanlıkta iki vuruş eder.
- (7) Tükürükçü 150 pikselden atar, asidi en az 1 saniye havada kalır ve düşeceği yer halkayla görünür. Kaç tükürükçü olursa olsun havada en çok iki asit bulunur.
- (7) Tablodaki eksik geceler (2, 4, 7, 9) dolduruldu ve bütçeler gerçek oyunu oynayan botla ayarlandı; eski ve yeni değerler `docs/DENGE.md` içindedir. Metindeki sayılarla en zor gece final değil 9. geceydi.
- (11) Dengeyi ölçen usta bot, savuruşunu bir vuruşun en çok zombiye değeceği yana çevirir. Geceler mermi bitince kaybediliyor; yalnız yüzde 20 iyi nişan alan bot orada ortalamadan farksızdı ve iki hedefin aralığı aynı anda tutmuyordu.
- (13) Bot da yuvarlanır: köşeye sıkışınca usta on seferin dokuzunda, ortalama beşinde, acemi ikisinde aklına getirir. Yuvarlanmayan bot, oyuncunun elindeki kaçışı yok sayıyor ve geceleri olduğundan zor gösteriyordu.
- (7) Aylağın bütçedeki ağırlığı 100'dür, öteki türler onun yanında seyrek gelir; yoksa ucuz türler sürüyü tek tipe çevirir.
- (7) Dev yalnız gecenin son dalgalarında ve bir dalgada en çok bir tane gelir: 6. ve 7. gecede 1, 8. gecede 2, 9. ve 10. gecede 3, sonra 4.
- (7) Üssün gündüz belirgin biçimde gürültülü bırakılan yanı, gecenin ilk iki dalgasının geldiği yan olur. Bot bunu sürüyü projektörün önüne çekmek için denedi, kazancı ölçüm payını aşmadı.
- (7) Alacakaranlıkta oyuncuya yakın bölgelerde yatanlar da uyanır; geç dönen, yolda sürüyle karşılaşır.
- (7) Bir gecede ilk kez görülen tür, o gecenin son dalgasında kesin vardır.
- (7) Sonsuz modda gece bütçesi 30.000'de durur; sahne o noktadan çok önce doludur.
- (7) Sonsuz'un rekoru yalnız dayanılan geceleri sayar. Takvimin gününü sayınca her gece ölüp sabah uyanmak da rekor kırıyordu.
- (7) Yakın dövüş vuruşu oyuncunun kendi duvarlarının üstünden geçer. Mermi de kendi duvarlarından, pencereden ve açık kapıdan geçer.
- (7) Çoban, canı dörtte üçe, yarıya ve dörtte bire inince kükrer ve üssün sigortasını attırır. Kükremeyi yalnız 48 piksel yakınına düşen bomba, molotof ya da işaret fişeği keser; ışığın yarıçapı eklenince fişek 187 pikselden kesiyordu ve kükreme hiç duyulmuyordu.
- (7) Son dalga temizlenip çevre durulunca oyuncu yatağa girebilir; zaman yalnız o uyurken hızlanır. Gecenin son 30 saniyesinde gökyüzü ağarır.
- (7) Şafakta kalan sürü dağılır, en yakın bölgenin uyuyanlarına katılır.
- (7) Gece üste olmayan oyuncu için de sürü üsse gider; dalgaların bir kısmı onun izini sürer. 10. gece hedef oyuncudur.
- (7) İz, oyuncunun kendini son ele verdiği yerdir (yüksek ses, açıkta ışık, attığı bir şey). Avcılar onun yerini her an bilseydi ışığı söndürüp saklanmanın bir anlamı kalmazdı.
- (7) Nöbetçinin vurduğu zombi nöbetçiye gider, saklanan oyuncuya değil; dalgadakiler yolunu değiştirmez.
- (7) Silahlar tablodaki hızla ateş eder: saniyenin altmışta birine yuvarlanan beklemenin artığı sonraki atışa sayılır. Yoksa makineli tüfek saniyede 11 yerine 10 mermi atıyordu.
- (11) Özel modun kalabalık ayarı gündüzün bölgelerini de çoğaltır, yalnız dalgaları değil.
- (10) “Aldığın hasar” ayarı her tür hasarı azaltır, düşmeyi ve yangını da. Enfeksiyonu 100 olan oyuncu yine dönüşür.
- (3) Zırhlı, resmî bir üniforma değil hurda demirden zırh ve kaynakçı maskesi taşır.
- (7) Dalganın çoğu 22 saniye önce yola çıkar, ışığın dışında ötekileri bekler; beklerken ışığa yakalanan hemen gelir. Bekleyenler kapıya dayanmış sayılmaz: uyarıdan önce yanan lamba hâlâ boş avluyu aydınlatır.
- (7) Zombi sınırı doluyken gelen dalga sırada bekletilmez: oyuncunun görmediği en uzak gezinenler bölgelerine sayı olarak döner, yerlerini sürü alır. Yoksa telefonda kalabalık bir gün geceyi kolaylaştırırdı.
- (7) Gecenin son dalgası, o gece ilk kez görülecek türlere yetmiyorsa eksiği önceki dalgalar biriktirir; ilk Dev her zorlukta 6. gece gelir.
- (7) Gövdenin sığmadığı bir aralık yol sayılmaz, sürü çevresinden dolaşır; iki duvar arasındaki dar sokaktan ise Dev de geçer. Yolda sıkışan zombi üsse hiç varmaz, dalga eksik kalırdı.
- (7) Asit, üstekileri ve oyuncunun yanında yürüyenleri de yakar, ama oyuncuya verdiğinin yarısı kadar; yerdeki asitten kendiliklerinden çekilirler. Asidin düşeceği yeri gösteren halkayı yalnız oyuncu görür.
- (7) Dev kimi kovalıyorsa ona hücum eder; koşusu duvara, oyuncuya ya da üstekilerden birine çarpınca biter. Yoksa önündeki nöbetçiyi bırakıp duvarın arkasındaki oyuncuya koşardı.
- (7) Patlama kapıyı, camı ve çiti de kırar; barikat varsa arkasındakinin yerine darbeyi o alır. Yoksa Patlak, kapalı bir evin önünde boşuna patlardı.
- (11) Kalabalık ayarı ne olursa olsun bölgeler gündüz sahnenin en çok dörtte üçünü doldurur, her biri nüfusunun aynı payını gösterir; gelen dalgaya yer kalır.
- (7) 9. gece Çoban bir kez uzakta belirir, çünkü telsiz o gün çanını haber verir: sıradaki dalganın geleceği yanda, karanlıkta durur, çanını üç kez çalar ve erir; yalnız görüntü ve sestir, vurulamaz ve zarar vermez.

## Üretim ve üs

- (8) Üs, "burası üssüm" denen yatağın çevresindeki 384 pikselliktir. Bina değiştirmek günde bir kez, gündüz yapılır.
- (8) Sandık, kamp ateşi, meşale ayağı, mızrak, yay, çalar saat, silah feneri ve büyük şarjör için tarif eklendi; metinde adları geçiyor, kaynakları yoktu.
- (8) Dikenli tel 4 değil 2 metal, 40 çivi 2 değil 1 metaldir; balta 45 yerine 48 vurur ve bir Koşar'ı tek vuruşta indirir.
- (8) Duvar, sınırın her karesine ayrı konur: üç karelik garaj kapısı üç parça ister. Araya kapı konabilir ya da dar bir geçit bırakılabilir, bir parça düşünce garajın tamamı açılmaz. Bedel buna göre hesaplandı: itfaiyenin dokuz parçası çelik olana dek tablodaki bütün yapılarla 262 metal ve 77 parça tutar, on günün geliri 450 metal ve 90 parçadır.
- (8) 16 tabanca mermisi 1 metal ve 1 kimyasaldır (metinde 10); 4 fişekle aynı hasarı verir.
- (8) Günlük metal geliri 28 değil 45, kimyasal 3 değil 5, odun 60 değil 50'dir. Metindeki gelir, metindeki donanıma yetmiyordu.
- (9) Zombi puanı kimin öldürdüğüne bakmaz: tuzakla ve taretle savunan oyuncu da seviye atlar.
- (9) İlk günün on iki dersi birlikte tek seviye eder, hikâyenin her adımı 80 puandır. Dersler adım kadar puan verince ilk dövüşün ortasında yetenek kartı açılıyordu.
- (8) Sökülen bahçenin sebzesi ve yağmur toplayıcının suyu oyuncuya geçer, çantaya sığmayan ayağının dibine düşer; toplanmamış ürün sökümle yok olmaz.
- (8) Jeneratör ve taret sökülürken kuruldukları günün bedeli sayılır. Bugünün bedeli sayılınca, Tamirci üsteyken ucuza kurup o yokken sökmek yoktan metal veriyordu.
- (9) 5. üs seviyesinin, “Kalmak” sonunun ve başarımın istediği 6 kişi, oyuncudan başka altı kişidir. Metin evde altı kişi deyince yanında beş kişi olan oyuncu, gelmeyecek bir onayı bekliyordu.
- (8) Fareyle tutulan duvar, imlecin yakınındaki açıklığa kendiliğinden oturur ve neyi kapatacağını yazar (pencere, kapı, boşluk); görüntü o sırada kaymaz. Oyuncuların ilk kırık pencereyi kapatması beş denemeyi buluyordu.
- (8) Son kurulan yapı 20 saniye içinde sökülürse bedelinin tamamı geri gelir. Yanlış yere konan bir duvar yüzünden kimse ilk gecesini kaybetmesin.
- (8) Kazıklı çukurun üstünde kalan düşüş sayısı yazar; kullanılmış ile yeni çukur aynı görünüyordu.
- (8) Kendi duvarının önünde duran oyuncuya "Pencereden geç" değil "Üstünden geç" sunulur, çünkü aştığı odur.

## Kayıt

- (11) Şafak ve elle kaydın yanında bir **askı kaydı** vardır: oyun 10 saniyede bir ve sekme gizlenirken durumu yazar, dönünce kaldığı yerden açar. Tek Can ve Günün Tohumu'nda da çalışır.
- (11) Askı kaydı IndexedDB'nin yanında localStorage'a da yazılır; Safari kapanırken IndexedDB'ye yazmayı kaybediyor.
- (11) Sekme kapanırken "Emin misin?" sorulmaz: askı kaydı o anı zaten tutar, soru yalnız araya girerdi.
- (11) Tek Can ve Günün Tohumu son darbeyle kapanır, iki saniye sonra kararan ekranla değil; düşerken menüye kaçmak bir can daha vermez.
- (11) Son gecede elle kayıt yoktur: ölen oyuncu gecenin başına döner, o kayıt en yenisi kalmalıdır.
- (11) Oyunun kendiliğinden yazdığı kayıt tutmazsa oyun bunu söyler; kimse sormadığı için kimse bakmaz.
- (11) Kayıtlı oyun, kasabası hangi sürümle kurulduysa onunla sürer. Yeni sürüm kasabayı değiştirse de eski oyununa dönen oyuncu duvarını ve sandığını bıraktığı yerde bulur.
- (11) Silmeden önceki soru basılan düğmenin üstüne gelmez ve ilk yarım saniye dokunuşu duymaz; iki hızlı dokunuş bir oyunu silemez.
- (11) Dosyadaki kayıt dolu bir yuvaya da alınabilir. Oyun önce sorar, eski kaydı ancak dosya okunduktan sonra bırakır.
- (11) Bir oyun aynı anda yalnız bir sekmede sürer. Onu son açan sekme alır, öteki menüye döner ve nedenini söyler. İki sekmede açık kalan oyunun eskisi yenisinin üstüne yazıyor, saatlerce süren oyun kayboluyordu.
- (11) Geliştirici adresiyle açılan oyunun kendi yedek yuvası vardır; deneme için açılan bir gece gerçek oyunun yerine geçmez.
- (11) Süren gece, başka bir sekmenin açtığı yeni sürümden etkilenmez: eski dosyalarla biter, kaydeder, menüsü yeni sürümü önerir.
- (11) Yeni sürüm hazır olunca “Yenile” ana menüden başka duraklatma sayfasında ve defterin ilk sayfasında da çıkar, çünkü oyunu hiç kapatmayan oyuncu menüye günlerce uğramaz. Önce oyunu kaydeder; elle kaydın kapalı olduğu yerde askı kaydı yeter. Şafağın kendi sayfası yoktur, onun yerini defterin ilk sayfası tutar.

## Telefon ve duraklatma

- (4) Geri hareketi açık sayfayı kapatır, sayfa yoksa duraklatır. Duraklatma ekranındaki ikinci geri siteden çıkarır; oyuncuyu sayfaya hapsetmek istemedik.
- (11) Android'de oyun tam ekran başlar. iPad'de önerilmez: parmağı aşağı çekmek Safari'nin tam ekranını bitirir, sol çubuk da tam bunu yapar. Gerçek cihazda denenmedi.
- (10) Telefon çevrilince oyun durur, çünkü başparmakların yeri değişir. Oyun sürerken ekranın kararması engellenir.
- (11) Tarayıcının hızlandırıcısı kapalıysa bu ayrıca yoklanmaz: çizim süresini ölçen denetçi iki saniyede bir kaliteyi bir kademe düşürür, sonuç aynıdır.
- (7) Tarayıcının düzenini tanımadığı oyun kolunda eksenlere güvenilmez; eskiden karakter kendi kendine bir yana nişan alıyordu. Ayrı bir düğme öğretme sayfası yok, Ayarlar > Tuşlar her eylemi kolun herhangi bir düğmesine bağlar ve kolun tanınmadığını söyler.
- (10) Telefonda tek başparmakla oynama, ayrı ateş düğmesi ve düğme saydamlığı seçenekleri yapılmadı. Üçü de gerçek telefonda birinin eli ister; denenmeden eklenen denetim seçeneği yarım kalır. Düğme boyu, solak düzen ve üç kademe nişan yardımı vardır.
- (10) Duraklatmadan dönerken 3, 2, 1 yalnız 260 piksel içinde kovalayan biri varsa sayılır. Her dönüşte saymak, haritaya bakıp çıkanı bekletirdi.
- (10) Küçük telefonda görevin ve ipucunun satırları başparmağın düğmelerinin yanında biter, haberler son satırın altında başlar; büyük yazı seçen de ipucunu sonuna kadar okur.
- (12) Oyunun dosyalarından biri gelmezse sayfa onu bir kez, tarayıcının belleğini atlayarak yeniden ister; yayından hemen sonra eski sayfa, artık olmayan dosyaları isteyebilir. Yine gelmezse iki dilde ne yapılacağını söyler. Bunu ana betikten ayrı küçük bir betik yapar, çünkü ana betik gelmeyince oyun hiçbir şey söyleyemez.
- (10) Uyarı sesleri telefonun hoparlöründe de duyulur: 500 Hz altı kesilince en çok 7 desibel yitirirler; kalp atışı 12 desibele kadar yitirebilir ve telefonda yükseltilmez, çünkü aynı anda resmin kenarları da kararır.
- (10) Yazı boyu oyunun göstergesini de üç adımda büyütür: büyük, küçüğün iki katına kadar çıkar, pencereye sığmazsa kısılır, orta ikisinin arasında kalır. Yoksa dik telefonda ve 1024 x 768 pencerede ayar yalnız menüleri değiştirirdi.
- (10) Haberler ve yazıyla verilen sesler göstergenin boş bıraktığı yerde durur; can çubuğunu, yuvaları ve oyuncuyu örtmez. Yer yetmeyince önce satır sayısı, sonra harf boyu küçülür, uzun haber en son iki parçada gelir; hiçbir haber yarım kalmaz.
- (10) Açık sayfada haber, düğme ve sekme örtmeyen bir kenarda çıkar. Başlığı bir an örtebilir, çünkü okunamayan başlık bekler, basılamayan düğme oyuncuyu oyalar.
- (10) Açık bir sayfa varken yakındaki eşyanın ipucu çizilmez, çünkü tuşlar o sırada sayfanındır. Dokunmatikte yeri haberle kapanan ipucu da çizilmez, aynı şeyi düğme söyler.
- (10) Titreşim ayarı yalnız titreyebilen yerde görünür: dokunmatik cihazda tarayıcı titreşimi biliyorsa ya da bağlı oyun kolunun motoru varsa. Hiçbir şey yapmayan ayar bozuk sanılır.
- (10) Kenarın altında süren liste alt kenarda noktalanarak solar, sonuna gelince solma kalkar; telefon kaydırma çubuğunu ancak liste kaydırılınca gösterir.
- (10) Kendiliğinden açılan sayfa, ortalık üç saniye sakin kalmadan gelmez ve ilk anda tıklama kabul etmez; dövüşürken basılan tuş yetenek seçiyordu.
- (10) İşi değişen telefon düğmesi yarım saniye uyur, kaybolan düğmenin yerine dokunmak atış sayılmaz: son tahtayı koyan parmak yuvarlanıyor ya da tabancayı ateşliyordu.
- (10) Tabanca eldeyken doldurma düğmesi, bir zombi kol boyuna girince ya da doldurulacak bir şey kalmayınca iter. Telefonda tabancayla itmenin başka yolu yoktu.
- (10) Çantada bir eşya yer değiştirince seçili yer değil eşya izlenir; adlar farenin altında yazar, Tab açtığı sayfayı kapatır.
- (9) Görevlerin söylemediği on şey (koşmak, itmek, yuvarlanmak, ısırık, gözler, kulak, gündüz jeneratör, pano, harita, avlu boşken ışık) ilk işe yaradığı anda bir kez söylenir. Yalnız ayarlar sayfasında duran tuşu kimse bulmuyordu.
- (10) Yakıt satırı dakika değil oyunun saatini söyler ("04.30 gibi biter"); gerçek dakikayı oyuncu geceyle karşılaştıramıyordu. Silahın sesi de metreyle yazar.
- (9) Dalga bitince ekranın üstünde bittiği yazar, ışık avluya zombi çekiyorsa ampulün yanında kaç zombi fazla geleceği yazar (`+%45 zombi`). Yalın yüzde hiçbir oyuncuya bir şey anlatmadı.
- (9) Avlu boşken ışığı söndürmek bir kez öğretilir, sürü gelirken yeniden yakmak da. İlki tek başına söylenince oyuncu bir sonraki dalgayı karanlıkta karşılıyordu.
- (9) Gece söylenen ders günün görevini ve yıldızını ekranda tutmaz; geceleyin gidilecek yer yoktur.
- (9) İlk işi biten geceden sonra ekranda kaçıncı gecenin atlatıldığı ve kaç zombinin devrildiği yedi saniye yazar; sabahın karşılığı küçük bir başarım kutusu değil, bu andır.
- (10) Akım yokken sigorta düğmesi lambaları yalnız hazırlar. Merak edip gündüz basan, akşam avluyu nedensiz karanlık buluyordu; kendiliğinden yanan şalter de akımı bekler.
- (10) Elde bir şey tükenince (bandaj, yiyecek, fırlatılan) son silah ele döner; telefonda yuvarlak düğme eldekini kullanır, yakında zombi varsa iter.
- (10) E tuşu, uyanık bir zombi beş kare içindeyken kapıyı, duvarı ve kaçışı öne alır; not, çekmece, cep, onarım bekleyen kamyonet arkada kalır. Kapıyı kapatmak isteyen oyuncunun önüne okunacak kâğıt geliyordu.
- (8) Malzemesi biten hasarlı duvarın önünde neyin eksik olduğu yazar ve arkasında sürü varken üstünden atlamak önerilmez; onarım için basılı duran parmak oyuncuyu sürünün içine atıyordu.
- (8) Üssün bir tanesi yeten yapıları (tezgâh, jeneratör, ocak, telsiz, revir, sandık) kurulunca elden çıkar; duvar ve kazık elde kalır, çünkü onlardan sıra sıra kurulur.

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
- (10) Yanıp sönen ışık saniyede üçten azdır: atış, patlama, şimşek ve arızalı lamba tek sayaçtan izin alır, izin alamayan yumuşak yanar ya da olduğu gibi kalır; yoksa her biri kendi sınırına uyarken hep birlikte aşarlar. Ayarlardan bütün parlamalar ve sarsıntı ayrı ayrı kapanır.
- (3) Katmanlar ekran kartında değil bellekte tutulur (`willReadFrequently`): oyun her resmi kendisi hesapladığı için karttan geri okumak çizimin kendisinden uzun sürüyordu. Pencere başka ekrana taşınınca görüntü yeni ekranın noktalarına göre yeniden ölçülür.
- (10) Başlık resminin yazı tarafı karartılır; arkada itfaiyenin gerçek avlusu, oyunun kendi çizim motoruyla canlı durur.
- (3) Kamera dönünce yeni yön hazır olana kadar eski resim durur, en çok 0,8 saniye; komşu yönler yalnız kamera yerinde dururken önceden hazırlanır, yoksa yavaş telefonda her dönüş oyunu dondurur.
- (6) Sis uzağı oyuncudan da saklar: kalan görüş mesafesinin yarısından sonra koyulaşır, çatılar üstünde kalır; yoksa sis yalnız zombinin görüşünü kısar ve oyuncuya bedava üstünlük verir.
- (3) Gece sisi gökyüzünden koyu ve neredeyse gridir; ateş ve lamba ancak böyle seçilir, mavi sis uzağı tek renk bir levhaya çevirir.
- (3) Kardaki izler ayrı bir listede durur ve her resimde bitmiş zemine basılır: her yönden aynı görünürler, karla birlikte giderler ve kasabanın hiçbir parçası onlar için yeniden çizilmez.
- (7) Görüntünün dışından gelen asit ya da patlama oyuncuya değince ekranın o kenarı 1,2 saniye kızarır, çünkü atanı resimde göremez.
- (3) Tabela harfleri duvarın değil ekranın piksel sütunlarına oturur ve levha en dar açıya yetecek kadar uzundur; yoksa yandan bakınca harfler çizgi yitirir, ECZANE başka bir sözcük gibi okunur.
- (3) Birbirine değen kayalar tek dağdır, aralarına çizgi yalnız biri öndekinden 7 pikselden çok alçaksa girer; her blok çerçevelenince yamaç dev kaldırım taşlarına benzer.
- (10) Başlık resminde ateş, insanlar ve itfaiyenin tabelası yazının boş bıraktığı yerdedir: geniş ekranda sağda, dik telefonda altta; yoksa tabela logonun harfleri arasından görünür.
- (10) 16 piksel her yerde 1 metredir, bisikletle gidilen yol da öyle ölçülür. Ayrı bir ölçüyle iki kilometre, ekranda yazan uzaklığa göre 1400 metrede doluyordu.
