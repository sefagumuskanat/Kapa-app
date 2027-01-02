# KAPAMETRE: çalışma notları

Bu dosya her oturumun başında okunur. Ürün kuralları `README.md` içinde,
projenin durumu ve geçmişi `PROJE-GUNLUGU.md` içinde; burada yalnızca çalışma
biçimiyle ilgili kalıcı notlar var.

## Günlük tutma

Kullanıcının talimatı (2 Ocak 2027): uygulamayla ilgili yapılan her işlem
`PROJE-GUNLUGU.md` dosyasına işlenir. Dosya projenin devir notudur; başka bir
sohbetin ya da başka bir yapay zekânın projeyi oradan sürdürebilmesi için
tutulur.

- Her işlemden sonra "Günlük" bölümünün en altına tarihli kayıt eklenir: ne
  yapıldı, neden, sonuç ne oldu. Kod dışı işler de (Play Console, AdMob,
  derleme, yükleme, video) yazılır.
- Durum değiştiyse aynı dosyadaki "Şu anki durum" ve "Açık işler" de
  güncellenir.
- Kayıt, işi yapan commit ile birlikte gider; iş depoya dokunmuyorsa kayıt
  ayrı commit olarak gönderilir.
- Depo herkese açık: günlüğe parola, anahtar, kişisel e-posta, erişim kodu ya
  da kimlik bilgisi yazılmaz.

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

## Durum

Güncel durum, açık işler ve bugüne kadar yapılanlar `PROJE-GUNLUGU.md` içinde.
