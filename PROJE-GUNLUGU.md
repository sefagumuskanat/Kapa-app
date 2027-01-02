# KAPAMETRE proje günlüğü

Bu dosya projenin devir notudur. Amacı: proje başka bir sohbette ya da başka
bir yapay zekâ ile sürdürülecek olursa, o kişi ya da araç yalnızca bu dosyayı
okuyarak nerede kaldığımızı ve işlerin nasıl yapıldığını anlayabilsin.

**Kural:** Uygulamayla ilgili her işlemden sonra bu dosyanın en altındaki
"Günlük" bölümüne tarihli bir kayıt eklenir; durum değiştiyse "Şu anki durum"
ve "Açık işler" de güncellenir. Kayıt işi yapan commit ile birlikte gider.
Depo herkese açıktır: bu dosyaya parola, anahtar, kişisel e-posta, erişim kodu
ya da kimlik bilgisi yazılmaz; yalnızca nerede durdukları yazılır.

Başlarken okunacaklar: bu dosya → `CLAUDE.md` (çalışma biçimi) → `README.md`
(ürün kuralları ve mimari).

## 1. Proje kimliği

| | |
| --- | --- |
| Ad | KAPAMETRE. KAPA = "Kaç Paralık Adam". Slogan: "Kaç paralık adamsın?" |
| Ne yapar | Kullanıcı sahip olduklarını yazıyla kaydeder; uygulama kaç para ettiğini, toplamını ve kâr-zararını gösterir |
| Kitle | Bireysel, eğlence amaçlı kullanıcı. İş insanı ya da yatırımcı değil |
| Paket adı | `com.kapametre.app` |
| Mağaza adı | "KAPAMETRE: Kaç Paralık Adamsın", geliştirici adı "Art Atölye Medya" |
| Teknoloji | Expo SDK 57, React Native 0.86, React 19, TypeScript (strict) |
| Depo | GitHub `sefagumuskanat/Kapa-app` (herkese açık) |
| Çalışma dalı | `claude/kapametre-react-native-app-pk110f`. Depodaki tek dal bu; başka dala izinsiz gönderilmez, istenmeden PR açılmaz |
| Denetim | `npm run check` (tsc + eslint + vitest). 2 Ocak 2027'de 319 test geçiyor |

## 2. Değişmez kurallar

- KAPAMETRE banka, yatırım tavsiyesi, pazar yeri, sosyal ağ ya da fotoğraflı
  envanter uygulaması **değildir**.
- Sunucu yok. Veriler telefonda kalır; e-posta istenmez.
- Dış siteden veri kazıma, sahte "canlı" fiyat, gerçek finansal garanti yok.
- Premium yalnızca iki şeydir: fiyatların kendiliğinden güncellenmesi ve
  reklamsız kullanım.
- MVP'den şaşılmaz. Akıllı ekleme (fiş, fatura, ekran görüntüsü okuma) cihazın
  içinde çalışır.
- Rakamlar tahmindir; her yerde "yatırım tavsiyesi değildir" notu durur.

## 3. Şu anki durum (2 Ocak 2027)

- **Google Play:** Yayında. 1.3.1 (5) sürümü 1 Ocak 2027'de üretime çıktı,
  60 ülkede, %100 kullanıma açık. 1.3.2 (6) güncellemesi 2 Ocak'ta incelemeye
  gönderildi; onaylanınca kendiliğinden yayına girer (yönetilen yayınlama kapalı).
- **App Store:** Yok. iOS derlemesi çalışıyor ama yayın için ücretli Apple
  geliştirici hesabı gerekiyor.
- **Reklam (AdMob):** Gerçek reklam birimleri bağlı. 2 Ocak'ta uygulama AdMob'da
  mağaza sayfasına bağlandı; app-ads.txt doğrulaması AdMob'un yeniden taramasını
  bekliyor.
- **Abonelik:** Google Play Billing bağlı. Ürün kimlikleri
  `kapametre.premium.monthly` ve `kapametre.premium.yearly`.
- **Pazarlama:** 18 reklam videosu hazır, 28 senaryo bekliyor (`sosyal medya/`).

## 4. Nerede ne var

### Depoda

| Yol | İçerik |
| --- | --- |
| `src/` | Uygulama kodu: `screens`, `components`, `services` (değerleme, fiyat, abonelik, reklam, hatırlatma), `catalog`, `content` (metinler), `ocr`, `billing`, `ads`, `config`, `theme` |
| `tests/` | Vitest testleri |
| `plugins/` | Expo yapılandırma eklentileri (imza, izinler, iOS sahne ayarı) |
| `brand/` | Kurumsal kimlik: `KIMLIK.md`, logo ve simge dosyaları |
| `store/` | Mağaza metni ve sürüm notları, ekran görüntüleri, gizlilik politikası, Play Console form cevapları |
| `pazarlama/video-fikirleri.md` | 46 reklam videosunun fikir ve senaryo belgesi |
| `sosyal medya/` | Hazır videolar (her biri kendi klasöründe: video, kapak, başlık ve açıklama, senaryo) ve `bekleyenler/` |
| `scripts/video/` | Videoları uygulamanın web sürümünden kaydeden üretim hattı (`README.md` içinde anlatılıyor) |
| `scripts/store/`, `scripts/brand/` | Mağaza ekran görüntüsü ve kimlik görseli üreten betikler |
| `CLAUDE.md` | Çalışma biçimi ve mağaza işlerinin adım sırası |

### Depoda olmayanlar (sahibinin Mac'inde)

| Ne | Nerede | Not |
| --- | --- | --- |
| Proje klasörü | `Desktop/1- Çalışmalar/2- uygulama/kapametre/Kapa-app` | Deponun yerel kopyası |
| Yardımcı betikler | Aynı klasörün yanındaki `betikler/` | Derleme, Play Console ve AdMob'u Chrome üzerinden sürme, yedekleme. Ne işe yaradıkları `CLAUDE.md` içinde |
| Yükleme anahtarı | Ev klasöründeki `keystores/` | Play'e giden paketleri imzalar. Kaybolursa güncelleme çıkarılamaz; `betikler/kapa-anahtar-yedekle.sh` yedekler. **Depoya asla girmez** |
| İmza parolaları | `~/.gradle/gradle.properties` | Depoda ve ortam değişkeninde değil |
| İnceleme erişim kodu | `kapametre/kapa-inceleme-kodu.txt` | Google incelemecisinin Premium'u açması için. Kaynakta yalnızca tuzlanmış özeti var; açık hâli depoya, videoya, sohbete yazılmaz |
| Son mağaza paketi | `kapametre/KAPAMETRE-1.3.2.aab` | 2 Ocak 2027 derlemesi |

### Hesaplar ve dış hizmetler

| Hizmet | Ne için | Not |
| --- | --- | --- |
| Google Play Console | Yayın, abonelikler, incelemeler | Geliştirici hesabı "Art Atölye Medya" (kişisel hesap). Hesap ve uygulama numaraları `betikler/kapa-chrome.mjs` içinde |
| Google AdMob | Reklam | Android ve iOS için ayrı uygulama kaydı var |
| TesterPass | Kapalı testin 12 test kullanıcısı | Ücretli hizmet; test bitti |
| artatolye.com (Hostinger) | Geliştirici web sitesi | Kökünde `app-ads.txt` var; mağaza sayfasında bu adres yazıyor |
| Fiyat kaynakları | Altın, döviz, kripto | Truncgil, Gramhane, TCMB, CoinGecko; hepsi anahtarsız. Zincir ve yedekleme sırası `README.md` "Fiyat kaynakları" bölümünde |

## 5. İşler nasıl yapılır

- **Kod değişikliği:** değiştir → `npm run check` → commit → çalışma dalına gönder.
- **Güncelleme yayınlama:** adım sırası `CLAUDE.md` içinde ("Play Console ve
  AdMob işleri nasıl yapılır").
- **Telefona deneme kurulumu:** `betikler/kapa-build.sh` (APK; deneme mağazası
  ve test reklamları açık). Mağaza paketi için `kapa-build.sh aab` (ikisi de kapalı).
- **Video üretimi:** `npm run video -- Y-02`; ayrıntı `scripts/video/README.md`.
- **Mağaza formları:** Play Console'daki beyanların cevapları ve gerekçeleri
  `store/play-formlari.md` içinde.

## 6. Açık işler

| İş | Durum |
| --- | --- |
| 1.3.2 (6) incelemesi | Google'da bekliyor |
| AdMob app-ads.txt doğrulaması | AdMob'un yeniden taramasını bekliyor; gerekirse AdMob'da "Güncellemeleri kontrol edin" |
| App Store yayını | Ücretli Apple geliştirici hesabı gerekiyor. "App Store ve Google Play'de" diyen 5 video (Y-01, Y-03, Y-04, Y-11, Y-18) bu çıkışı bekliyor |
| Gramhane v2 anahtarı | 1 Şubat 2027'den önce alınmalı (bkz. `README.md`, `.env.example`) |
| Gizlilik politikası adresi | Mağazadaki bağlantı çalışma dalındaki dosyayı gösteriyor; dal silinirse kırılır. Kalıcı bir adrese taşınmalı |
| Bekleyen videolar | Y-05 (mağaza sayfası, telefondan çekilecek), Y-07 (uygulamada ekleme sesi yok), Y-16 ve Y-17 (görselden okuma yalnızca telefonda; ekran kaydı gerek), I-01…I-24 (influencer çekimi) |
| Tüccar durumu beyanı ve ödeme profili | Hesap sahibinin kendi yapacağı işler |

## 7. Günlük

Kayıtlar eskiden yeniye sıralıdır; yenisi en alta eklenir. Kod değişikliklerinin
ayrıntısı commit geçmişindedir (`git log`); burada ne yapıldığı ve neden
yapıldığı özetlenir.

### 2026-08-16 / 17: ilk sürüm

- Uygulamanın ilk hâli yazıldı: sunucusuz varlık kaydı ve değerleme.
- Ton ve kimlik belirlendi: KAPA = "Kaç Paralık Adam".
- Kurulumsuz çalışan web sürümü eklendi; Expo SDK 52'den 57'ye yükseltildi.
- 13 maddelik revizyon: katalog, kayıt, hatırlatma, paylaşım. Döviz ve kripto,
  Premium fiyat kapısı, sade kayıt, reklam yerleşimleri geldi.
- Eski kayıtların göçü düzeltildi (güncelleyen kullanıcıda 0 TL görünüyordu).

### 2026-12-14: fiyat altyapısı ve telefonda ilk denemeler

- Bugünkü değer tahmini eklendi: enflasyon + eskime + kondisyon.
- Canlı fiyat beslemesi açıldı (Gramhane, TCMB, CoinGecko); ikinci kaynak olarak
  Truncgil eklendi, sonra birinci kaynak yapıldı. Yen ölçek hatası yakalandı.
- Ücretsiz sürümde elle fiyat girişi dürüst metinle yeniden yazıldı.
- Uygulama simgesi, açılış ekranı ve derleme yapılandırması hazırlandı.
- Telefonda çıkan hatalar giderildi: kripto ve döviz eklenemiyordu (kaydetme
  sessizce çöküyordu), hatırlatma ilk güncellemeden sonra susuyordu.

### 2026-12-15: arayüz, mağaza bağlantıları, akıllı ekleme

- Açık tema ve kabartmalı yüzeyler; süs emojileri yerine vektör simgeler.
  Sürüm 1.1.0.
- Test altyapısı ve gerçek linter kuruldu; imza ayarı prebuild'den sağ çıkacak
  hâle getirildi; gereksiz üç izin paketten çıkarıldı.
- Gerçek AdMob ve gerçek Google Play Billing bağlandı; deneme mağazası yedekte
  kaldı. iOS AdMob kimliği eklendi.
- Premium ikiye indirildi (otomatik fiyat + reklamsız). Kâr/zarar alım alım
  hesaplanır oldu. Paylaşım görseli story boyutuna getirildi.
- Akıllı ürün ekleme yazıldı (fiş, fatura, ekran görüntüsünden taslak) ve gerçek
  faturalarla düzeltildi: yanlış ürün tanıma, toplam tutarın bulunması, binlik
  ayracının kuruş sanılması, bulanık görseller.
- İki denetim turu: bedava Premium açığı, katlanan bilezik değeri, 1.500 doların
  1,5 dolar sanılması, bağlantı kopunca son bilinen fiyat, hatırlatmalar.
- Açılıştaki geçiş reklamı AdMob kuralı gereği kapatıldı. Sürüm 1.2.0 (3).
- "Lüks" görsel dil: fildişi, mürekkep, altın. Eklenen şeye göre kutlama (altın
  eklenince altın yağıyor).
- Kurumsal kimlik: kadran simgesi içinde "K.A. / P.A.", alt alta "K.A.P.A. METRE"
  yazı logosu.
- iOS açılışta kapanıyordu; pencere sahne (UIScene) yaşam döngüsüne geçirildi.

### 2026-12-16 / 17: mağaza hazırlığı ve kapalı test

- Sürüm 1.3.0 (4) dahili test paketi olarak derlendi.
- Mağaza paketi hazırlandı: metinler, ekran görüntüleri, gizlilik politikası,
  Play Console form cevapları.
- Google incelemecisi için erişim kodu eklendi (Premium ekranında "Kodum var").
- Sürüm 1.3.1 (5): piyasa fiyatı belli olan kalemlerde (altın, gümüş, döviz,
  kripto) üç fiyat yerine tek fiyat. Pazarlıkla satılanlarda üç fiyat duruyor.
- 17 Aralık: Play Console'da uygulama kurulumu tamamlandı, 1.3.1 (5) kapalı test
  kanalında (Alpha) yayınlandı. Test kullanıcıları TesterPass'in Google Grubu
  üzerinden eklendi.

### 2026-12-28 / 29: reklam videoları

- `pazarlama/video-fikirleri.md` yazıldı: 22 yapay zekâ, 24 influencer videosu.
  Kullanıcının isteğiyle hepsi baştan sona reklam olarak yeniden kuruldu: her
  video uygulamayı tanıtıyor ve indirmeye yönlendiriyor.
- Video üretim hattı kuruldu (`scripts/video/`): uygulamanın web sürümü bir
  telefon çerçevesi içinde kare kare kaydediliyor. Kredi harcamadan 18 video
  üretildi; `sosyal medya/` içinde başlık ve açıklamalarıyla duruyor.
- İlk 13 video yalnızca "Google Play" diyor. Sonraki 5 video ve bundan sonra
  üretilecekler "App Store ve Google Play'de" diyor (kullanıcının isteği).
- Video çekerken bulunan iki metin hatası düzeltildi: 999.500 TL üstü toplamlar
  "1000 bin" diye yuvarlanıyordu; ilk seviye metni boş durum metniyle çelişiyordu.

### 2026-12-31 / 2027-01-01: kapalı testin bitişi ve yayın

- 31 Aralık: Play Console "12 test kullanıcısı 13 gündür kayıtlı" diyordu; test
  geri bildirimi ve kilitlenme kaydı yoktu.
- 1 Ocak: 14 gün doldu. Üretim erişimi başvurusu gönderildi (form cevapları:
  TesterPass ile 12 test kullanıcısı, kilitlenme yok, iki metin düzeltmesi bir
  sonraki güncellemede). Aynı gün Google üretim erişimini onayladı.
- 1 Ocak: 1.3.1 (5) üretime alındı, 60 ülke eklendi, incelemeden geçti ve
  **uygulama Google Play'de yayına girdi.** IARC yaş derecelendirmesi yürürlükte.

### 2027-01-02: ilk güncelleme ve yayın sonrası işler

- Sürüm 1.3.2 (6) hazırlandı: iki metin düzeltmesini mağazaya taşıyor. Mac'te
  derlendi, imzası doğrulandı, üretim kanalına yüklendi ve incelemeye gönderildi.
- Paket yükleme yöntemi değişti: eski betik dosyayı yerel sunucudan çektiriyordu
  ve artık çalışmıyor. Yenisi (`betikler/kapa-play-upload-parca.mjs`) dosyayı
  Chrome'a parça parça aktarıyor.
- AdMob'da KAPAMETRE (Android) Google Play sayfasına bağlandı. Doğrulama
  app-ads.txt'ye takıldı: dosya artatolye.com'da hazırdı, eksik olan mağaza
  sayfasındaki web sitesi alanıydı. Alan `https://artatolye.com` olarak
  kaydedildi.
- `CLAUDE.md` eklendi: çalışma biçimi, yardımcı betikler, güncelleme sırası.
- Bu günlük başlatıldı.
