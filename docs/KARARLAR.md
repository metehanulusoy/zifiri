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
- (5) Göle düşen çalar saat, onu duyan herkesi en yakın kıyıya çağırır.
- (5) Varışı geceye kalacak grup çağrılmaz, çünkü gecenin kendi sürüsü vardır. Çağrılan grubun toplandığı yer kayda yazılır; oyun o sekiz saniyede kapanıp açılsa da sürü çığlığın geldiği yandan gelir.
- (5) Avluda tek zombi kalsa da ışık boşa yanmış sayılmaz; oyuncu kaç zombinin kaldığını göremez.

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
- (9) Kuleyi onarırken ya da panzehiri yaparken yenen darbe işi böler ama yapılmış süreyi silmez; altı saniyelik iş kaldığı yerden sürer. Öteki işler baştan başlar, çünkü kısadırlar.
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
- (4) Kamyonetin görevi aracın içindekini sayar (akü, lastik, üç yakıt) ve çalışmaya hazır olunca kapısı yalnız sürücüye açılır. Hazır olana dek yalnız gereken üç bidonu alır, çantadakinin tamamını değil; sonra depo yalnız kapağın başında doldurulur.
- (10) Yetişmeyen vuruş ve kendi duvarına dayanan kamyonet kısa bir söz alır, her biri 75 saniyede en çok bir kez; sık tekrarlanan söz okunmaz.
- (10) Ölüm yaprağı, gecenin dalgasıyla gelen zombiyi oyuncunun sesine ya da ışığına bağlamaz; dışarıda kaldığını ya da hangi kapının açık olduğunu söyler. Gündüz "karanlık" yalnız kapalı yer için sebep sayılır. Çantasında ilacı olana, onu kullanmadığı söylenir.
- (4) Kapı kenarına, direğe ya da köşeye takılan oyuncu, bastığı yönde biraz yana alınıp çevresinden geçirilir; kapalı olandan, duvardan ve çapraz aralıktan geçemez. Duvarlar ekranda eğik durduğu için herkes aynı köşelerde takılıyordu.
- (4) Arama bir basışla yakındaki öteki bedene ve çekmeceye de geçer; kutu açılınca, çanta dolunca ya da yakına zombi gelince durur. İkinci basış işi ancak bir buçuk saniye sonra keser, çünkü sabırsız ikinci basış aramayı yanlışlıkla bozuyordu; yürümek her zaman keser.
- (7) Yakın vuruş ve itme, oyuncunun kendi duvarının üstünden 8 piksel daha uzağa yetişir. Barikatı döven zombi duvardan biraz geride durur; onu onarabilen ama vuramayan oyuncu levyeyi bozuk sanıyordu.
- (4) Eldekiyle o an vurulacak olanın çevresinde krem çizgi durur; yoksa vuruşun nereye yettiğini hiçbir şey göstermez.
- (4) Gündüz evinde ölen oyuncu uyandığında başındaki sürü yok olmaz: yatağın 200 piksel yakınında kimse kalmaz, oradakiler 420 piksele kadar avluya dağılır, çoğu yatar. Ölmek evi boşaltmanın en ucuz yolu olmasın.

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
- (12) “Basılı tut” ayarını açana arama ipucu da basılı tutmayı söyler; ayara uymayan ipucu yanlış tuş öğretir.
- (2) Barikat ipucunun süresi ancak kırık pencereye 10 metreden yakınken işler. Adım karşı kaldırımdaki bakkalda açılır, ipucu yolda çıkınca pencerenin önünde söyleyecek söz kalmıyordu.
- (2) Hedef görüntüye girince küçük bir yıldız onun üstünde asılı durur, “Dışarı çık” adımında kapının üstünde. Yalnız kenardaki yıldızla yetinen oyuncu, yanına vardığı yerde neyi aradığını göremiyordu.
- (6) Şafakta her bölgenin üçte ikisi yeniden yatar, üssün çevresindekiler de. Herkes ayakta kalsaydı gündüz sessiz yürümenin bir anlamı olmazdı.
- (9) Santralin büyük şalteri türbinin yanındaki konsoldadır ve denenebilir: tek elin yetmediğini, “Kalmak” sonunun koşulları sağlanınca da onuncu sabahı söyler. Notların ve alt başlığın gösterdiği kol, dokunulamayan bir dekor olarak durmasın.
- (9) 10. günün olayı her zaman yardım kolisidir; çerçi o güne de düşebilince oyunların yarısında 7 ile 9. günler arasındaki ziyareti kayboluyordu. Çerçi dostu yeteneği onu, yetenek alındıktan sonraki ilk öğleden başlayarak her gün getirir.
- (10) Kasanın pusulası, kasa açılana kadar defterin Kâğıtlar sayfasında yeri ve bulunan rakamlarla durur; oyuncunun ona günler sonra ihtiyacı olur.
- (2) İlk günün bir adımının üstü ancak oyuncu onu gerçekten yapınca çizilir: bakkal adımı dükkâna girince, raf adımı dükkândaki bir dolap açılınca biter. Oyuncu bahçeden çıkmadan çizilen satır deftere güveni bitiriyordu. Uyuyan birinin yanından geçmek yolda bir kez ders olarak söylenir; yalnız rafların başında biri uyuyorsa hedef olur.
- (9) Hikâyenin hedefleri sıra beklemez. Ekranda tek ana hedef durur; defter o gün yapılabilen ötekileri yeri, gereği ve ne işe yaradığıyla sıralar, yıldız seçilene döner, hangisi yapılırsa o anda sayılır. Kamyoneti kuramayan oyuncu günlerce tek satıra bakıyordu, oysa kule, telsiz ve numuneler açıktı.
- (9) Akü ve lastiğin yıldızı oyuncuya değil üsse en yakın saklanma yerinde durur, parça bir yerde bırakıldıysa orayı gösterir. Oyuncuya göre seçilen yıldız yolun yarısında öbür eve atlıyordu.
- (9) Kapanan bir son o anda söylenir ve nedeni defterde kalır: telsizci ölünce tahliye kapanır, kule hedefi düşer; altı kişi kalmayınca “Kalmak” için uyarı gelir. Defter tutulamayacak bir söz vermez. Panzehir bu listede yoktur, çünkü kaybolan numune ertesi sabah yerine döner.
- (9) Hikâyenin dört sonundan da aynı kasabada, on birinci sabahtan sonsuz oyuna geçilir; metinler devam etmekten söz ederken oyun menüye bırakıyordu. Günün Tohumu sürmez, çünkü herkes aynı sabah biter. Ana menüye dönenin kaydı onuncu akşamda kalır, böylece başka bir son denenebilir.
- (9) Kuralları değiştirilmiş (Özel) oyunun geceleri sonsuz mod rekoruna sayılmaz; sakin kurulmuş bir kasaba rekoru anlamsız kılardı.
- (2) İlk günün dersleri bitince 20.00’ye kadar kendini işaretleyen dört iş kalır: kapılara barikat, sabaha yeten yakıt, yanında bir bandaj, en sonda açık kapı ve kırık pencere. Kapılar sondadır, çünkü ötekiler için dışarı çıkılır. Çalışan jeneratörün yakıtı o anki yüke, kapalı olanınki üç bidona göre ölçülür.
- (2) İlk günün kalanında defter insan aramayı, aküyü ve lastiği de önerir; hava kararırken hedef kendiliğinden ilk geceye döner. Dersleri sabah bitiren oyuncunun akşama kadar tek işi beklemekti.
- (2) Üretimin sandıktaki malzemeyi de kullandığı ilk gün üste bir kez söylenir. Bu ders, üç işi bir nefeste sayan “hazırlan” dersinin yerini aldı; o işler artık listededir.
- (10) Hikâyenin bir hedefi bitince sıradaki, adıyla ve ipucuyla hemen görünür. Yedi saniyelik bekleme yalnız gecenin atlatıldığını söyleyen satırın durduğu sabaha aittir; gün içinde yıldız sessizce yer değiştiriyordu.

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
- (7) İz, oyuncunun kendini son ele verdiği yerdir (yüksek ses, açıkta ışık, attığı bir şey). Avcılar onun yerini her an bilseydi ışığı söndürüp saklanmanın bir anlamı kalmazdı. Üssün 384 piksel çevresinde ise sürü onun yerini bilir; saklanmak daha uzakta işe yarar.
- (7) Nöbetçinin vurduğu zombi nöbetçiye gider, saklanan oyuncuya değil; dalgadakiler yolunu değiştirmez.
- (7) Silahlar tablodaki hızla ateş eder: saniyenin altmışta birine yuvarlanan beklemenin artığı sonraki atışa sayılır. Yoksa makineli tüfek saniyede 11 yerine 10 mermi atıyordu.
- (11) Özel modun kalabalık ayarı gündüzün bölgelerini de çoğaltır, yalnız dalgaları değil.
- (10) “Aldığın hasar” ayarı her tür hasarı azaltır, düşmeyi ve yangını da. Enfeksiyonu 100 olan oyuncu yine dönüşür.
- (3) Zırhlı, resmî bir üniforma değil hurda demirden zırh ve kaynakçı maskesi taşır.
- (7) Dalganın çoğu 22 saniye önce yola çıkar, ışığın dışında ötekileri bekler; beklerken ışığa yakalanan hemen gelir. Bekleyenler kapıya dayanmış sayılmaz: uyarıdan önce yanan lamba hâlâ boş avluyu aydınlatır.
- (7) Zombi sınırı doluyken gelen dalga sırada bekletilmez: oyuncunun görmediği en uzak gezinenler bölgelerine sayı olarak döner, yerlerini sürü alır. Yoksa telefonda kalabalık bir gün geceyi kolaylaştırırdı.
- (7) Gecenin son dalgası, o gece ilk kez görülecek türlere yetmiyorsa eksiği önceki dalgalar biriktirir; ilk Dev her zorlukta 6. gece gelir.
- (7) Gövdenin sığmadığı bir aralık yol sayılmaz, sürü çevresinden dolaşır; iki duvar arasındaki dar sokaktan ise Dev de geçer. Yolda sıkışan zombi üsse hiç varmaz, dalga eksik kalırdı.
- (7) Asit, üstekileri ve oyuncunun yanında yürüyenleri de yakar, ama oyuncuya verdiğinin yarısı kadar. Halkayı yalnız oyuncu görür; onlar asidi düşmesine 0,3 saniye kala fark edip kenara çekilir, asitte ve ateşte durmaz, çevresinden dolaşır. Nöbetçi, üstüne tükürülen pencereden kısa süre geri durur.
- (7) Dev kimi kovalıyorsa ona hücum eder; koşusu duvara, oyuncuya ya da üstekilerden birine çarpınca biter. Yoksa önündeki nöbetçiyi bırakıp duvarın arkasındaki oyuncuya koşardı.
- (7) Patlama kapıyı, camı ve çiti de kırar; barikat varsa arkasındakinin yerine darbeyi o alır. Yoksa Patlak, kapalı bir evin önünde boşuna patlardı.
- (11) Kalabalık ayarı ne olursa olsun bölgeler gündüz sahnenin en çok dörtte üçünü doldurur, her biri nüfusunun aynı payını gösterir; gelen dalgaya yer kalır.
- (7) 9. gece Çoban bir kez uzakta belirir, çünkü telsiz o gün çanını haber verir: sıradaki dalganın geleceği yanda, karanlıkta durur, çanını üç kez çalar ve erir; yalnız görüntü ve sestir, vurulamaz ve zarar vermez.
- (10) Üssün kapısı, penceresi ya da duvarı açılınca haber yerin adını söyler; iki dalga arasında hâlâ açıksa bir kez daha söyler. Oyuncu açığı ısırıktan öğrenmemelidir.
- (7) Yerdeki asit, kaç birikinti üst üste gelirse gelsin bir kez yakar; üç birikinti saniyede 24 can götürüyordu. Doğrudan isabet ayrıca sayılır.
- (7) Gece üste sayılmak da izlenmek de üssün 384 pikseline bakar; 640 pikselken komşu evde oturan geceyi bedavaya getiriyordu.
- (7) Yatağı kırılan üs artık hedef değildir: dalgadakiler oraya uğramadan oyuncunun izine gider, iz bir odada bitiyorsa odaya girer. Komşu eve konan ikinci yatak bütün geceyi üstüne çekiyordu.
- (7) Sese ya da ışığa gelen, kaynağını bulursa ona vurur: çalışan jeneratör, yanan projektör, kamp ateşi, meşale ayağı, çalar saat, son 12 saniyede korna çalan kamyonet. Bir kaynağa aynı anda en çok üç zombi vurur. Boşta çalışan jeneratör sürüyü saatlerce bedavaya oyalıyordu.
- (7) 8. gece yeni bir tür getirmez, onun yerine kendi biçimi vardır: üçüncü dalga evin çevresinde, ışığın kıyısında bekler ve biri çığlık atınca beş yandan birden gelir. Bütçe aynıdır; bu gece 7. gecenin tekrarıydı.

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
- (10) Taret yalnız ışıkta duranı vurur. Sigorta panosu bu yüzden sustuğunu söyler, çünkü "Çalışıyor" yazan ama ateş etmeyen taret bozuk sanılıyordu.
- (10) Yiyeceğin resmi erzak torbasıdır: rafta bulgur, makarna ya da ekmek olan şey çantada tek kalem yiyecektir ve haber bunu söyler.
- (10) Üretim kartının ilk satırı eşyanın ne işe yaradığını söyler. Sökünce geri gelen malzeme düğmenin üstünde durur, çünkü altındaki satır kesiliyordu.
- (8) Duvarın hayaleti hiçbir yeri kapatmayacaksa ya da bir yanı açık kalacaksa soluktur ve bunu yazar. Odanın ortasındaki barikat da mavi görünüyor, altı odun boşa gidiyordu.
- (8) Kurulan yapı elden bırakılır; yalnız sıra hâlinde dizilenler (duvarlar, elektrikli çit, dikenli tel, kazık çukuru) sonraki için elde kalır.
- (8) Yapı eldeyken etkileşim tuşu yalnız kapıda çalışır, başka ipucu da çizilmez; yatağın yanında duvar kuran oyuncu yanlışlıkla uyumaz.
- (8) Dövülen jeneratör canının yarısı gidince susar ve elle yeniden çalıştırılır. Oyuncu evde yokken gürültüsü yüzünden bütünüyle kırılmasın.
- (9) Üstekiler kapı ağzına yerleşmez ve kapının ortasında durmaz. Gece kapı önünde nöbet tutulmaz, nöbetçi içeriden bakar.
- (9) Çerçi evde yapılmış eşyaya içindeki malzeme kadar değer biçer, emeği saymaz. Bir metalden çıkan kırk çivi on metal ediyordu, yirmi metal bütün tezgâhı alıyordu.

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
- (11) Kayıtları dosyaya çıkarma ve dosyadan alma yalnız Kayıtlar sayfasındadır; ayarlardaki satır oraya götürür. Oyun sürerken yalnız nerede olduğu yazar, çünkü başka bir kayıt açmak süren geceyi bitirirdi.

## Telefon ve duraklatma

- (4) Geri hareketi açık sayfayı kapatır, sayfa yoksa duraklatır. Duraklatma ekranındaki ikinci geri siteden çıkarır; oyuncuyu sayfaya hapsetmek istemedik.
- (11) Android'de oyun tam ekran başlar. iPad'de önerilmez: parmağı aşağı çekmek Safari'nin tam ekranını bitirir, sol çubuk da tam bunu yapar. Gerçek cihazda denenmedi.
- (10) Telefon çevrilince oyun durur, çünkü başparmakların yeri değişir. Oyun sürerken ekranın kararması engellenir.
- (11) Tarayıcının hızlandırıcısı kapalıysa bu ayrıca yoklanmaz: çizim süresini ölçen denetçi iki saniyede bir kaliteyi bir kademe düşürür, sonuç aynıdır.
- (7) Tarayıcının düzenini tanımadığı oyun kolunda eksenlere güvenilmez; eskiden karakter kendi kendine bir yana nişan alıyordu. Ayrı bir düğme öğretme sayfası yok, Ayarlar > Tuşlar her eylemi kolun herhangi bir düğmesine bağlar ve kolun tanınmadığını söyler.
- (10) Telefonda tek başparmakla oynama, ayrı ateş düğmesi ve düğme saydamlığı seçenekleri yapılmadı. Üçü de gerçek telefonda birinin eli ister; denenmeden eklenen denetim seçeneği yarım kalır. Düğme boyu, solak düzen ve üç kademe nişan yardımı vardır.
- (10) Duraklatmadan dönerken 3, 2, 1 yalnız 260 piksel içinde kovalayan biri varsa sayılır. Her dönüşte saymak, haritaya bakıp çıkanı bekletirdi.
- (10) Küçük telefonda görevin ve ipucunun satırları başparmağın düğmelerinin yanında biter, haberler son satırın altında başlar; büyük yazı seçen de ipucunu sonuna kadar okur.
- (12) Dik telefonda büyük yazı seçilince görev levhası, oyuncunun başının üstüne sığmıyorsa ayağının altına, yuvaların üstüne iner. 390 × 664 ekranda her görevde oyuncunun yüzünü örtüyordu.
- (12) Yatay telefonda, altında uyanık ve görülen bir zombi duran düğme ve başparmak halkası solar, o çekilince geri gelir. Nişan alınan yan tam da düğmelerin altıdır. Etkileşim düğmesi sözü okunsun diye solmaz; görülmeyen zombiyi de solan düğme ele vermez.
- (12) Oyunun dosyalarından biri gelmezse sayfa onu bir kez, tarayıcının belleğini atlayarak yeniden ister; yayından hemen sonra eski sayfa, artık olmayan dosyaları isteyebilir. Yine gelmezse iki dilde ne yapılacağını söyler. Bunu ana betikten ayrı küçük bir betik yapar, çünkü ana betik gelmeyince oyun hiçbir şey söyleyemez.
- (10) Uyarı sesleri telefonun hoparlöründe de duyulur: 500 Hz altı kesilince en çok 7 desibel yitirirler; kalp atışı 12 desibele kadar yitirebilir ve telefonda yükseltilmez, çünkü aynı anda resmin kenarları da kararır.
- (10) Yazı boyu oyunun göstergesini de üç adımda büyütür: büyük, küçüğün iki katına kadar çıkar, pencereye sığmazsa kısılır, orta ikisinin arasında kalır. Yoksa dik telefonda ve 1024 x 768 pencerede ayar yalnız menüleri değiştirirdi.
- (10) Haberler ve yazıyla verilen sesler göstergenin boş bıraktığı yerde durur; can çubuğunu, yuvaları ve oyuncuyu örtmez. Yer yetmeyince önce satır sayısı, sonra harf boyu küçülür, uzun haber en son iki parçada gelir; hiçbir haber yarım kalmaz.
- (10) Haber açık sayfanın başlığını, düğmelerini ve sekmelerini, saati ve hedefi örtmez; yer yoksa yana ya da aşağı kayar. Telefonda haberler teker teker gelir ve hedefin altından başlar.
- (10) Açık bir sayfa varken yakındaki eşyanın ipucu çizilmez, çünkü tuşlar o sırada sayfanındır. Dokunmatikte yeri haberle kapanan ipucu da çizilmez, aynı şeyi düğme söyler.
- (10) Harita ve defter okunurken bir avcı altı kareye yaklaşırsa kâğıt kendiliğinden iner ve bunu bir satır söyler. Yanında zombi varken açan kapatılmaz; çanta ve inşa açık kalır, çünkü onlar o anda işe yarar.
- (10) Titreşim ayarı yalnız titreyebilen yerde görünür: dokunmatik cihazda tarayıcı titreşimi biliyorsa ya da bağlı oyun kolunun motoru varsa. Hiçbir şey yapmayan ayar bozuk sanılır.
- (10) Kenarın altında süren liste alt kenarda noktalanarak solar, sonuna gelince solma kalkar; telefon kaydırma çubuğunu ancak liste kaydırılınca gösterir.
- (10) Kendiliğinden açılan sayfa, ortalık üç saniye sakin kalmadan gelmez ve ilk anda tıklama kabul etmez; dövüşürken basılan tuş yetenek seçiyordu.
- (10) İşi değişen telefon düğmesi yarım saniye uyur, kaybolan düğmenin yerine dokunmak atış sayılmaz: son tahtayı koyan parmak yuvarlanıyor ya da tabancayı ateşliyordu.
- (10) Tabanca eldeyken doldurma düğmesi, bir zombi kol boyuna girince ya da doldurulacak bir şey kalmayınca iter. Telefonda tabancayla itmenin başka yolu yoktu.
- (10) Çantada bir eşya yer değiştirince seçili yer değil eşya izlenir; adlar farenin altında yazar, Tab açtığı sayfayı kapatır.
- (9) Görevlerin söylemediği on bir şey (koşmak, itmek, yuvarlanmak, ısırık, gözler, kulak, gündüz jeneratör, pano, harita, avlu boşken ışık, görüşü çevirmek) ilk işe yaradığı anda bir kez söylenir. Yalnız ayarlar sayfasında duran tuşu kimse bulmuyordu.
- (10) Yakıt satırı dakika değil oyunun saatini söyler ("04.30 gibi biter"); gerçek dakikayı oyuncu geceyle karşılaştıramıyordu. Silahın sesi de metreyle yazar.
- (9) Dalga bitince ekranın üstünde bittiği yazar, ışık avluya zombi çekiyorsa ampulün yanında kaç zombi fazla geleceği yazar (`+%45 zombi`). Yalın yüzde hiçbir oyuncuya bir şey anlatmadı.
- (9) Avlu boşken ışığı söndürmek bir kez öğretilir, sürü gelirken yeniden yakmak da. İlki tek başına söylenince oyuncu bir sonraki dalgayı karanlıkta karşılıyordu.
- (9) Gece söylenen ders günün görevini ve yıldızını ekranda tutmaz; geceleyin gidilecek yer yoktur.
- (9) İlk işi biten geceden sonra ekranda kaçıncı gecenin atlatıldığı ve kaç zombinin devrildiği yedi saniye yazar; sabahın karşılığı küçük bir başarım kutusu değil, bu andır.
- (10) Akım yokken sigorta düğmesi lambaları yalnız hazırlar. Merak edip gündüz basan, akşam avluyu nedensiz karanlık buluyordu; kendiliğinden yanan şalter de akımı bekler.
- (10) Elde bir şey tükenince (bandaj, yiyecek, fırlatılan) son silah ele döner; telefonda yuvarlak düğme eldekini kullanır, yakında zombi varsa iter.
- (10) E tuşu, uyanık bir zombi beş kare içindeyken kapıyı, duvarı ve kaçışı öne alır; not, çekmece, cep, onarım bekleyen kamyonet arkada kalır. Kapıyı kapatmak isteyen oyuncunun önüne okunacak kâğıt geliyordu.
- (10) Camı kırma önerisi en sona kalır: gürültüsü sokağı uyandırır ve geri alınmaz. Vitrin önündeki cebi arayan oyuncu camı kırıyordu.
- (8) Malzemesi biten hasarlı duvarın önünde neyin eksik olduğu yazar ve arkasında sürü varken üstünden atlamak önerilmez; onarım için basılı duran parmak oyuncuyu sürünün içine atıyordu.
- (8) Üssün bir tanesi yeten yapıları (tezgâh, jeneratör, ocak, telsiz, revir, sandık) kurulunca elden çıkar; duvar ve kazık elde kalır, çünkü onlardan sıra sıra kurulur.
- (10) Camda oynayana tuş tablosu yerine düğmelerin resmi gösterilir; tablo bir dokunuş ötededir. Telefonda tuş yoktur, aynı sayfa ona hiçbir şey anlatmıyordu.
- (10) Sayfa, cihazdaki kopyayla bağını her şeyden önce kurar ve iki saniyede bir kendisi de bakar. Safari yeni sürümü sayfa açıldıktan bir saniye sonra arıyor; bağ tam o anda kurulunca haber kayboluyordu (on açılıştan birinde).
- (10) Tuş sayfası sol ve sağ Shift, Ctrl ve Alt tuşlarını adıyla ayırır, yoksa aynı ad iki kez yan yana görünür.
- (10) Dik telefonda çanta, kutu, tezgâh ve inşa sayfası altta durur: kapatma düğmesi en altta, en çok basılanlar hemen üstünde, yazılar yukarıda. Çantada seçilen eşyanın kartı kemeri örtünce kemere hiçbir şey konamıyordu.
- (10) Çantada bir eşya seçiliyken boş bir hızlı yuvaya dokunmak onu oraya koyar; taşınan eşyanın kartı kapanır, düğme olmayan yere dokunmak da kartı kaldırır. Açık kalan kart sonraki dokunuşu yutuyordu.
- (10) Telefonda sargı, ilaç, yiyecek, içecek, pil, kitap ve meşale, hızlı yuvasına bir kez dokununca kullanılır; silah elde kalır. Bunlar nişan istemez, önce ele almak saldırı altında bir dokunuş daha demekti.
- (10) Telefonun yuvarlak düğmeleri yalnız daireleri ve 5 piksellik kenarlarıyla basılır; karenin köşesine değen parmak zombiye doğru yuvarlanıyordu.
- (10) Yatay telefonda yer varsa kamera düğmesi yürümeyen başparmağın yanındadır; ötekinde durunca yürürken kamera çevrilemiyordu.
- (10) İlk gün telefonun yuvarlak düğmelerinin altında adları yazar, ikinci gün kalkar; simgeyi öğrenen oyuncunun önünü yazı kapatmaz.
- (10) İnşa çarkı üstünden geçen fareyi değil, 0,12 saniye duranı dinler; yoksa 'Yerini seç' düğmesine varana kadar başka yapı seçiliyordu.
- (10) Yatay telefonda oyuncu ekranın değil, başparmakların, yuvaların ve haber satırının bıraktığı boşluğun ortasında durur; yoksa güneyden gelen ancak vurunca fark edilir. Dik telefonda ve masaüstünde ortada kalır.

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
- (10) Altyazı satırı sesin kaynağına bağlıdır: ses sürdükçe aynı satır yenilenir ve ok, sesin başladığı anı değil şimdiki yönü gösterir. Yeni bir şey söylemeyen kaynak gittikçe seyrek yazılır, çünkü art arda on kez okunan satır uyarı olmaktan çıkar.
- (10) "Duvarın arkasında" yalnız çok yakındaki ses için ve ikisinden biri çatı altındaysa yazılır; her köşenin ardı için yazılınca oyuncu yanlış eve giriyordu.
- (10) Yerden alınanın resminin yanında adı da yazar, birlikte alınanlar alt alta dizilir; küçük resimler tek başına ayırt edilmiyordu.
- (3) Çatının, duvarın ya da ağacın yarısından çoğunu örttüğü kişi düz bir gölge olarak görünür: yedi karodan yakın ve uyanık her zombi, kenar işaretinin haber verdiği avcı ile arayıcı, oyuncunun gördüğü ve bizden olan herkes. Kimse göremediği bir şeyden ölmemeli; kapalı evde uyuyan ise sır kalır.
- (3) Gölgenin rengi ne istediğini söyler: peşimizdeki kırmızı, arayan leylak, dolaşan soluk, bizden olan yeşil, kullanılabilen eşya altındır. Aynı anda en yakın 48 zombinin gölgesi çizilir, bizden olanlar ve vurulabilecekler hiç eksilmez; daha fazlası resmi yavaşlatır, bir şey de anlatmaz.
- (10) Dünyadaki yazılar (tuş, sayı, fiyat) ayakta duran kimsenin, oyuncunun, yapı taslağının ve birbirinin üstüne gelmez; yer yoksa en az örttükleri yerde durur. Dokunmatikte tuş yazısının yeri doluysa yazı hiç çizilmez, çünkü düğme aynısını söyler.
- (10) Ekranın kenarındaki işaretler (dalga, avcı, ev, hedefin yıldızı) en son çizilir ve yazılarla düğmelerden boş kalan yere geçer.
- (3) Göz için ışık saate bağlıdır: akşam 17:00'den sonra döner, 18:30'da belirgin loştur; böylece hava, yazı söylemeden önce kararır. Kuraldaki gün ışığı 18:00'e kadar tamdır, zombilerin görüşü değişmez.
- (2) Yeni oyunun ilk sekiz saniyesinde oyuncunun başının üstünde “Sen” yazar. Dört karodan yakın ve aynı evdeki kullanılabilir eşya yüksek bir şeyin ardında kalırsa altın gölgeyle görünür; ilk bakışta sandık ranzanın arkasındaydı.
- (3) Hiçbir zombi oyuncunun turuncusunu ya da montunun hardalını giymez, tek istisna oyuncunun eski bedenidir; kalabalıkta insan kendini renginden bulur.
- (3) Portre ile dünyadaki figür aynı tablodan giyinir; iki ayrı liste zamanla birbirinden uzaklaşmıştı.
- (10) Basık ekranda başlık resmindeki ateş, tabelaların altındaki boş köşede durur.
- (6) İnce kar çıplak yere doğru nokta nokta seyrelir; keskin kenar, çatıda ve yolda leke gibi durur.
