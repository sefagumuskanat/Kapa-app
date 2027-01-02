# KAPAMETRE: çalışma notları

Bu dosya her oturumun başında okunur. Ürün kuralları `README.md` içinde;
burada yalnızca çalışma biçimiyle ilgili kalıcı notlar var.

## İşi geri verme

Kullanıcının talimatı (2 Ocak 2027, Play'e 1.3.2 yüklenirken): Play Console
ve AdMob işlerini, paket yükleme ve incelemeye gönderme dahil, Claude kendisi
yapar; "yapamıyorum" deyip işi kullanıcıya bırakmaz. Kullanıcı izin
sorularından ve işin kendisine geri verilmesinden çok rahatsız.

Bunun pratikteki karşılığı (Claude'un yorumu):

- Bir yol tıkanınca önce başka meşru bir yol denenir; kullanıcıya dönülmez.
  Örnek: paket yüklemede yerel sunucu yöntemi çalışmayınca dosyayı parça
  parça aktaran betik yazıldı ve iş görüldü.
- Kullanıcı bir işi açıkça istediyse aynı komut bir kez daha denenir; otomatik
  modun kararı konuşmadaki açık talimata göre değişebiliyor.
- Otomatik modun engellediği bir adım başka araçla ya da parçalara bölünerek
  dolaştırılmaz. O durumda uzun açıklama yapılmaz: hangi tek tıklamanın
  kaldığı ve nerede olduğu tek cümleyle söylenir, işin geri kalanı sürdürülür.
- Sır, parola ve anahtar dosyaları için kurallar bundan etkilenmez.

## Play Console ve AdMob işleri nasıl yapılır

Kullanıcının Mac'inde, proje klasörünün yanındaki `betikler/` klasöründe
(depo dışında) Chrome'u süren yardımcılar var. Oturum açık Chrome kullanılır.

| Betik | İş |
| --- | --- |
| `kapa-build.sh aab` | Mağaza paketini derler ve imzayı doğrular. On dakikayı aşabilir; arka planda çalıştırılır |
| `kapa-chrome.mjs goto/click/eval/text/url` | Bir sekmeyi açar, metnini okur, düğmeye basar |
| `kapa-play-form.mjs plan.json` | Adım listesiyle form doldurur (`typeAt`, `pick`, `click`, `boxes`, `dump`) |
| `kapa-play-upload-parca.mjs` | Paketi açık sürüm taslağına yükler. Eski `kapa-play-upload.mjs` yerel sunucu kullanıyordu, artık çalışmıyor |

Güncelleme yayınlama sırası: sürüm numarası (`app.json`, `package.json`,
`package-lock.json`) ve sürüm notu (`store/magaza-metni.md`) → `npm run check`
→ dala gönder → `kapa-build.sh aab` → Üretim kanalında "Yeni sürüm oluştur" →
`kapa-play-upload-parca.mjs` → sürüm notu → İleri → Kaydet → Yayın özeti'nden
incelemeye gönder.

Bulut oturumunda Mac'e bağlantı, oturumun sunucusu değişince kopar;
`list_computer_folders` ve `request_computer_folder` ile yeniden kurulur.
Chrome uzantısının tıklama araçları yalnızca Mac'te çalışan yerel oturumda
vardır.

## Durum (2 Ocak 2027)

- Uygulama Google Play'de yayında: 1.3.1 (5), 1 Ocak 2027. 1.3.2 (6) incelemede.
- AdMob'da mağaza bağlantısı kuruldu; mağaza sayfasındaki geliştirici sitesinde
  app-ads.txt hazır.
- App Store'da yok; ücretli Apple geliştirici hesabı bekliyor.
