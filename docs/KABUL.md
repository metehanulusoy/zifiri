# Kabul listesi

Yapım metninin 13. bölümündeki her ölçüt, neyle sınandığı ve ne çıktığı. Komutlar deponun kökünden çalışır. Süre ve bellek 25 ve 26 Aralık 2026’da
10 çekirdekli bir Mac'te ölçüldü; telefon satırlarında işlemci dört kat yavaşlatıldı, bağlantı 9 Mbit/s hıza indirildi. Gerçek bir
telefonda ve gerçek oyuncularla denenmedi, o satırlar tarayıcıların telefon ölçüsündeki sonuçlarıdır.

## Faz 0. Depo ve yayın hattı

| Ölçüt | Neyle sınandı | Sonuç |
| --- | --- | --- |
| `npm ci && npm test && npm run build` hatasız biter | Temiz bir kopyada üç komut art arda; `ci.yml` her değişiklikte aynısını yapar | Geçti. 183 dosyada 1471 test yeşil, derleme hatasız |
| Yayın bağlantısı açılır | `deploy.yml` yayınladıktan sonra adres tarayıcıda açıldı | Geçti. [metehanulusoy.github.io/zifiri](https://metehanulusoy.github.io/zifiri/) açılıyor |
