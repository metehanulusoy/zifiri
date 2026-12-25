/** Happenings, jobs, the radio, the tower and the laboratory. */
export const events = {
  'event.way.n': 'kuzeyden',
  'event.way.e': 'doğudan',
  'event.way.s': 'güneyden',
  'event.way.w': 'batıdan',

  'event.board': 'Günün işleri',
  'event.board.d': 'Her sabah üç iş: bayrağa git, orada duran senin. Akşama kadar.',
  'event.board.none': 'Pano boş. Sabahı bekle.',
  'event.job': 'Günün işi',
  'event.job.warn': 'Haritada üç bayrak var: git, al, senin olsun. Akşama kadar.',
  'event.job.line': '{region}: {n} {item} al',
  'event.job.done': 'İş tamam. {n} {item} çantanda.',
  'event.job.over': 'Akşam oldu, panodaki işler kalktı.',
  'event.do.job': 'İstifi al',

  'event.helicopter': 'Helikopter',
  'event.helicopter.d': 'Sesi bütün kasabayı ayağa kaldırır. O geçerken kapalı bir yerde dur.',
  'event.helicopter.eve':
    'İtfaiyenin eski telsizi cızırdadı: Yarın öğlen vadiden helikopter geçecek, başınızı eğin.',
  'event.helicopter.warn': 'Uzaktan pervane sesi geliyor. Kapalı bir yere gir.',
  'event.helicopter.over': 'Helikopter geçti. Sürüler sesin peşine düştü, kendi yerleri şimdi tenha.',

  'event.aid': 'Yardım kolisi',
  'event.aid.d': 'Paraşütle iner, dumanla yerini belli eder. O dumanı yalnız sen görmezsin.',
  'event.aid.warn': 'Alçaktan bir uçak geçti. {region} tarafında paraşüt açıldı.',
  'event.aid.land': 'Koli yere indi. Dumanını sürü de görüyor.',
  'event.aid.done': 'Koliden çıkanları aldın. Şimdi oradan uzaklaş.',
  'event.do.aid': 'Koliyi aç',

  'event.trader': 'Çerçi',
  'event.trader.d': 'Öğlen gelir, iki dakika bekler. Para geçmez, mala mal.',
  'event.trader.warn': 'Yoldan çıngırak sesi geliyor. Çerçi üsse uğrayacak.',
  'event.trader.here': 'Çerçi geldi, tezgâhını açtı. Uzun kalmaz.',
  'event.trader.leave': 'Çerçi toplandı. Yolu açık olsun.',
  'event.trader.short': 'Verdiklerin yetmiyor, biraz daha koy.',
  'event.trader.deal': 'Anlaştık. Güle güle kullan.',
  'event.trader.closed': 'Çerçi tezgâhını topladı.',
  'event.do.trade': 'Takas et',

  'event.stranger': 'Yaralı yolcu',
  'event.stranger.d': 'Taşırsan üsse kadar gelir. Karar senin, ama önce ellerine bak.',
  'event.stranger.well':
    'Yaslandığı duvardan kalkamıyor, bacağını atkısıyla sarmış. “Beni burada bırakma” diyor ve iki elini uzatıyor.',
  'event.stranger.sick':
    'Yaslandığı duvardan kalkamıyor, bacağını atkısıyla sarmış. “Beni burada bırakma” diyor, bir elini ceketinden çıkarmıyor.',
  'event.stranger.warn': '{region} tarafından bir ses geliyor: Kimse yok mu?',
  'event.stranger.gone': 'Yolcunun sesi kesildi. Belki kalkıp gitmiştir.',

  'event.fuse': 'Sigorta attı',
  'event.fuse.d': 'Jeneratörün başına git, sigortayı elle değiştir.',
  'event.fuse.warn': 'Lambalar titriyor. Sigorta zorlanıyor.',
  'event.fuse.now': 'Sigorta attı. Jeneratörün başında elle değiştir.',

  'event.fog': 'Sis gecesi',
  'event.fog.d': 'Göz görmez, kulak duyar. Onlar için de öyle.',
  'event.fog.warn': 'Vadiden sis çıkıyor. Bu gece kulağına güven.',
  'event.fog.now': 'Sis kasabaya oturdu.',

  'event.horde': 'Göçen sürü',
  'event.horde.d': 'Kasabayı baştan sona geçer, durmaz. Saklan ya da bir sesle yolunu değiştir.',
  'event.horde.warn': 'Toprak titriyor. Büyük bir sürü {way} geliyor.',
  'event.horde.past': 'Sürü kasabadan çıktı. Şimdi nefes alabilirsin.',

  'event.call': 'Telsizden çağrı',
  'event.call.d': 'Biri yardım istiyor. Doğru da olabilir, tuzak da.',
  'event.call.true.0':
    'Telsizde bir ses: “{region} tarafındayım. Suyum bitti, kapıyı masayla kapattım. Penceremde mum yanıyor.”',
  'event.call.true.1':
    'Telsizde bir ses: “Pilim az, kısa keseceğim. {region} tarafında bir evdeyim, bacağım tutmuyor. Mumu görürsün.”',
  'event.call.trap.0':
    'Telsizde bir ses: “Yardım edin, {region} tarafındayım.” Aynı cümle, aynı aralıkla, dönüp duruyor.',
  'event.call.trap.1':
    'Telsizde bir ses: “{region} tarafındayız, gelin.” Ne sorsan cevap aynı, nefesi bile aynı yerde.',
  'event.call.light': '{region} tarafında bir pencerede ışık yanıp sönüyor.',
  'event.call.someone': 'Pencerenin dibinde biri oturuyor. Yaşıyor.',
  'event.call.nobody': 'Evde kimse yok, masada bir teyp dönüyor. Dışarıda ayak sesleri var.',
  'event.call.over': 'Çağrı kesildi.',

  'event.safe': 'Kooperatifin kasası',
  'event.safe.d': 'Üç rakam ister. Her biri ayrı bir evdeki kâğıtta yazılı.',
  'event.safe.known': 'Bulduğun rakamlar: {d0} {d1} {d2}',
  'event.safe.warn': 'Defterden bir pusula düştü: Kooperatif kasasının şifresi üç ayrı evde.',
  'event.safe.no': 'Kol oynamadı. Şifre bu değil.',
  'event.safe.yes': 'Kasa açıldı.',
  'event.safe.o0': 'Kolu çevir',
  'event.safe.o1': 'Vazgeç',
  'event.do.safe': 'Şifreyi gir',

  'event.fire': 'Yangın',
  'event.fire.d': 'Bir mahalle yanıyor. Oradan uzak dur, ışığı ne varsa çağırır.',
  'event.fire.warn': '{region} tarafında duman tütüyor. Hava kararınca tutuşacak.',
  'event.fire.now': '{region} tarafında yangın çıktı. Gökyüzü turuncu.',
  'event.fire.after': 'Yangın söndü. {region} tarafı artık daha tenha.',

  'event.dog': 'Sokak köpeği',
  'event.dog.d': 'Karnını doyurursan üsse gelir, gece yaklaşanı senden önce duyar.',
  'event.dog.warn': '{region} tarafından bir köpek sesi geliyor. Karnı aç gibi.',
  'event.dog.joined': 'Köpek yemeği bitirdi, üssün yolunu tuttu. Geleni artık senden önce o duyar.',
  'event.do.feed': 'Yiyecek ver',
  'event.do.feedNeed': 'Köpek aç, çantanda yiyecek yok',

  'event.birds': 'Kuşlar sustu',
  'event.birds.d': 'Kuşlar susarsa bir dakikan var. Işığı söndür, kapıyı kapat.',
  'event.birds.warn': 'Kuşlar birden sustu.',
  'event.birds.now': 'Dallar kırılıyor. Geliyorlar.',

  'event.do.tower': 'Kuleyi onar',
  'event.do.towerNeed': 'Kule için 20 metal, 8 parça gerek',
  'event.goal.done': 'Defterde üstü çizildi: {goal}',
  'event.tower.done': 'Kule yayında. Telsizci üsteyse helikopter artık çağrılabilir.',

  'event.do.sample': 'Numuneyi al',
  'event.sample.got': 'Numune sende. Elinde {n}, gereken 3.',
  'event.lab.open': 'Laboratuvarın kilidi pilini bitirdi. Kapı açık.',
  'event.do.lab': 'Panzehiri hazırla',
  'event.do.labNeed': 'Üç numune birden gerek',
  'event.lab.done': 'Panzehir hazır. Çobanın çanı artık kimseyi peşine takamaz.',

  'event.do.plant': 'Şalteri dene',
  'event.plant.alone': 'Tek başına olmaz. Bütün kasaba aynı anda yanmalı.',
  'event.plant.ready': 'Artık her sokağa biri düşüyor. Onuncu sabah bu kolu kaldırırsın.',

  'event.do.note': 'Oku',

  'event.do.listen': 'Telsizi dinle',
  'event.do.listenOff': 'Telsizde güç yok',
  'event.radio': 'Telsiz',
  'event.radio.d': 'Çoğu hışırtı. Arada bir yerlerden bir ses.',
  'event.radio.news': 'Haber',
  'event.radio.weather': 'Yarınki hava',
  'event.radio.calls': 'Çağrı',
  'event.radio.nocall': 'Bugün çağrı yok.',
  'event.radio.off': 'Telsizde güç yok.',
  'event.radio.none': 'Üste çalışan bir telsiz yok.',
  'event.radio.sky.clear': 'Yarın hava açık.',
  'event.radio.sky.rain': 'Yarın yağmur var. Yağmur sesini örter, sen de kuru kal.',
  'event.radio.sky.fog': 'Yarın sis çöküyor. Ne sen uzağı görürsün ne onlar.',
  'event.radio.sky.storm': 'Yarın fırtına var. Gök gürlerken silahı kimse ayırt edemez.',
  'event.radio.sky.snow': 'Yarın kar var. Kalın giyin, ateşten uzak kalma.',

  'event.radio.day.1':
    'Burası yayla. Sizin kasabanın ışıkları gece bir anda söndü. Arıza mı var? Duyan cevap versin.',
  'event.radio.day.2': 'Burası sahil. Otobüsler geldi, otuz dört çocuğun hepsi iyi. Öğretmenlerini soruyorlar.',
  'event.radio.day.3': 'Burası yayla. Bu akşam gökyüzü kızaracak, sürüler kudurur. Pencereleri sıkı kapatın.',
  'event.radio.day.4':
    'Burası sahil. Kulenizin lambası sönük, sizi bulamıyoruz. Kule yayına dönerse helikopter yollarız.',
  'event.radio.day.5': 'Burası yayla. Gece ormandan çan sesi geldi, önünde koyun yoktu. Çobanı gören yaklaşmasın.',
  'event.radio.day.6':
    'Burası sahil. Doktorumuz diyor ki üç numune bir araya gelirse ilaç çıkar. Bu gece de kızıl, dikkat.',
  'event.radio.day.7': 'Yükseklere erken kar düştü. Sürüler iniyor.',
  'event.radio.day.8': 'Kar bu yıl kasabaya kadar indi. Böylesini büyükler de hatırlamıyor.',
  'event.radio.day.9': 'Burası yayla. Bu gece yine kızıl. Çan sesi size doğru iniyor, haberiniz olsun.',
  'event.radio.day.10': 'Burası sahil. Bütün kanallar sustu, herkes sizi dinliyor. Sabaha bir ses verin.',
  'event.radio.more.0': 'Burası yayla. Bugün üç evin bacası tüttü. Geçen hafta bir taneydi.',
  'event.radio.more.1': 'Burası sahil. Köprüyü onarıyoruz, ağır gidiyor. Siz dayanın.',
  'event.radio.more.2': 'Bugün yalnız hışırtı var. Bazen o da iyi haberdir.',
  'event.radio.more.3': 'Burası yayla. Geceler uzuyor, odununuzu gündüzden kesin.',
  'event.radio.more.4': 'Burası sahil. Çocuklar kasabanın resmini yaptı. Hepsinde ışıklar yanıyor.',
  'event.radio.more.5': 'Burası yayla. Geçen sürüyü saydık, sonra saymayı bıraktık. Kapınızı sağlam tutun.',
} as const;
