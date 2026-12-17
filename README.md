# KAPAMETRE

> **Kaç paralık adamsın?**

**KAPA = “Kaç Paralık Adam”.** KAPAMETRE de tam olarak onu ölçüyor.

Neyin var yazıyorsun, uygulama üç ihtimalle kaç para ettiğini söylüyor ve sana bir karne
kesiyor. Hedef kitle ciddi yatırımcı değil — merakından ya da eğlence olsun diye açan
bireysel kullanıcı. Ton buna göre: mahalle ağzı, şakacı, samimi.
Expo SDK 57 + React Native 0.86 + React 19 + TypeScript.

Bu depo **gerçek backend gerektirmeyen** bir uygulama üretir: sunucu yok, hesap yok,
scraping yok. Fiyatlar herkese açık uçlardan doğrudan çekilir ve her değerin yanında
kaynağı yazar. Reklamlar gerçek AdMob'dur; abonelik gerçek Google Play Billing'dir
(mağaza yokken demo mağazaya düşer ve ekran bunu yazar).

---

## Ürün kuralı

KAPAMETRE **değildir**:

- banka veya ödeme kuruluşu
- yatırım tavsiyesi veren bir araç
- pazar yeri
- sosyal platform
- fotoğraf tabanlı envanter uygulaması

KAPAMETRE **sadece** şunu yapar: kullanıcının varlıklarını *metin tabanlı* olarak kaydeder ve
3 senaryoda değerler.

### Tonun tek kuralı

Şaka dürüstlüğü bozmaz. Değerin tahmin olduğu, yatırım tavsiyesi olmadığı ve verinin cihazda
kaldığı bilgisi espriyle yumuşatılır ama **asla gizlenmez**. Örneğin bir kalemin maliyeti
bilinmiyorsa uygulama uydurmaz, "kaça aldın?" der ve kâr/zarar hesaplamaz.

## Üç değerleme senaryosu

| Senaryo | Anlamı | Rolü |
| --- | --- | --- |
| 🏃 **Hızlı Satış** | "Acil param lazım" dersen | likidite iskontosu |
| 🤝 **Normal Satış** | Normal şartlarda satarsan | **ANA METRİK** — karne ve sıralama bunu kullanır |
| 🪑 **Tok Satıcı** | "Alıcıyı beklerim abi" dersen | sabır primi |

Altın, gümüş, döviz ve kriptoda bu ayrım **yoktur**: piyasa fiyatı bellidir, tek rakam gösterilir.
Fiyatın Premium'da otomatik çekilmesi ya da ücretsiz sürümde elle girilmesi bunu değiştirmez.

Dördüncü bir değer gösterilmez. Her değer **zorunlu olarak** güven skoru (`confidenceScore`),
kaynak etiketi ve zaman damgası ile birlikte sunulur — sahte kesinlik üretilmez.

---

## Kurulum

```bash
npm install
npm start          # Expo geliştirme sunucusu
npm run android    # veya: ios / web
npm run typecheck  # tsc --noEmit
```

### Emülatörde / telefonda çalıştırma

```bash
npm install
npx expo start --android     # emülatör açıkken
npx expo start               # QR → Expo Go
```

Proje güncel SDK'da olduğu için mağazadaki Expo Go doğrudan çalışır; ayrı bir
geliştirme derlemesi (dev build) gerekmez.

### Telefona kurulabilen APK

`android/` ve `ios/` klasörleri **depoda tutulmaz**; `app.json`'dan üretilirler. APK'yı
sıfırdan çıkarmak için gereken araç zinciri:

| Araç | Sürüm | Nereden |
| --- | --- | --- |
| JDK | **17** | Gradle araç zinciri bunu ister, 21 yetmez |
| Android SDK | platform 36 + build-tools 36.0.0 | `sdkmanager` |
| NDK | 27.1.12297006 | `react-native/gradle/libs.versions.toml` bunu sabitler |
| CMake | 3.30.5 | `ReactAndroid/build.gradle.kts` bunu ister |

```bash
export ANDROID_HOME=/yol/android-sdk
sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0" \
           "ndk;27.1.12297006" "cmake;3.30.5"

npx expo prebuild --platform android      # android/ üretir
echo "sdk.dir=$ANDROID_HOME" > android/local.properties
cd android && ./gradlew assembleRelease
# → android/app/build/outputs/apk/release/app-release.apk
```

Tek mimariyle denemek çok daha hızlıdır (4 yerine 1 kez C++ derlenir):

```bash
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

Derleme ağ olarak şu hostları ister: `services.gradle.org`, `dl.google.com`,
`repo.maven.apache.org`, `repo.reactnative.dev`, `www.jitpack.io`.

### Release imzası

Expo'nun şablonu `release` yapısını da debug anahtarıyla imzalar; Play Store böyle bir
paketi almaz. `android/` her prebuild'de yeniden üretildiği için build.gradle'ı elle
düzeltmek kalıcı değil — bu yüzden `plugins/withReleaseSigning.js` config plugin'i var.
Eklenti release yapısına gerçek bir `signingConfig` ekler ve anahtarı şu Gradle
özelliklerinden okur:

```properties
# ~/.gradle/gradle.properties — depoda DEĞİL, ortam değişkeninde DEĞİL
KAPAMETRE_UPLOAD_STORE_FILE=/mutlak/yol/kapametre-release.jks
KAPAMETRE_UPLOAD_STORE_PASSWORD=…
KAPAMETRE_UPLOAD_KEY_ALIAS=kapametre-upload
KAPAMETRE_UPLOAD_KEY_PASSWORD=…
```

Anahtar üretimi (bir kez):

```bash
keytool -genkeypair -v -keystore kapametre-release.jks -storetype PKCS12 \
  -alias kapametre-upload -keyalg RSA -keysize 4096 -validity 10000 \
  -dname "CN=KAPAMETRE, OU=KAPAMETRE, O=KAPAMETRE, L=Istanbul, C=TR"
```

Dört özellik birden tanımlı değilse eklenti hiçbir şey değiştirmez ve release yine debug
anahtarıyla imzalanır — yani anahtarı olmayan bir makinede derleme kırılmaz.

> **Anahtarı kaybetme.** Play Store'a bir kez bu anahtarla çıkıldıktan sonra güncelleme
> yalnızca aynı anahtarla imzalanabilir. Keystore dosyası ve parolası kaybolursa
> uygulama bir daha güncellenemez; yeni paket adıyla sıfırdan yayınlamak gerekir.
> Keystore ve `gradle.properties` depoya **girmez** (`.gitignore`: `*.jks`, `*.p12`,
> `*.key`); ikisini de ayrıca yedekle.

### Abonelik (Google Play Billing)

Abonelik `expo-iap` üzerinden doğrudan Play Billing'e bağlıdır. Ürün kimlikleri
`src/config/billing.ts` içinde:

| | Kimlik |
|---|---|
| Aylık | `kapametre.premium.monthly` |
| Yıllık | `kapametre.premium.yearly` |

Çalışması için Play Console tarafında sırayla şunlar gerekir:

1. Uygulama kaydı (`com.kapametre.app`) — **var**.
2. Faturalandırma kitaplığı içeren bir AAB'nin bir teste yüklenmesi. Play, paket
   yüklenmeden abonelik ürünü oluşturmaya izin vermiyor ("Yeni bir APK yükleyin").
3. Yukarıdaki iki kimlikle abonelik ürünlerinin oluşturulması.
4. Test için hesabın lisanslı test kullanıcısı olarak eklenmesi (aksi halde gerçek
   para çekilir).

Bunlar tamamlanana kadar uygulama **demo mağazaya** düşer: `prepare()` mağazadan fiyat
alamazsa `mock-store` devreye girer, ekran "Demo mağaza · paran gitmiyor" yazar ve
fiyatların yer tutucu olduğunu söyler. Yani eksik kurulum sessizce gerçek gibi görünmez.

**Sunucu doğrulaması yok.** Satın alma, Play'in cihazdaki yanıtıyla kabul edilir ve
`finishTransaction` hemen çağrılır (Android'de 3 gün içinde kapatılmayan satın alma
otomatik iade edilir). Sunucu taraflı doğrulamadan zayıftır; "arka uç yok" kararının
bilinçli sonucudur. Doğrulama sunucusu eklenirse `finishTransaction` çağrısı
doğrulamadan **sonraya** alınmalıdır.

İptal uygulama içinden yapılamaz (Google'ın kuralı): "Play'de yönet" düğmesi Play'in
abonelik ekranını açar.

Bulut derlemesi için `eas.json` hazırdır: `preview` profili APK, `production` profili
Play Store için AAB üretir (`eas build -p android --profile preview`). Expo hesabı ister.

### Kurulumsuz çalışan sürüm

```bash
npm run build:offline        # dist-offline/ üretir
```

`expo export` mutlak yollar (`/_expo/…`, `/assets/…`) ürettiği için çıktı yalnızca bir
sunucu kökünden çalışır. `scripts/build-offline-web.mjs` bu yolları belge-göreli hale
getirir; sonuç klasör nereye kopyalanırsa kopyalansın, `KAPAMETRE-BASLAT.html` dosyasına
çift tıklayarak `file://` üzerinden açılır. Node, sunucu veya internet gerekmez.

İlk açılışta demo portföy otomatik yüklenir: 22 ayar bilezik, çeyrek altın, gümüş külçe,
pırlanta tektaş, Kadıköy dairesi, araba ve maliyeti bilinmeyen bir telefon — yani her
fiyatlama modundan en az bir örnek. Ayarlar → Demo bölümünden yeniden yüklenebilir.

---

## Mimari

```
src/
├─ content/       vibes.ts — uygulamanın ağzı: tüm metin, ikon ve karne tonu tek dosyada
├─ types/         Domain modelleri (Asset, ValuationSnapshot, RankConsent, …)
├─ data/          storage.ts (yerel depo + örtme katmanı), catalog.ts, demoData.ts
├─ services/      Modüler servis katmanı — hepsi arayüz + mock implementasyon
├─ store/         AppContext (reducer tabanlı tek durum kaynağı)
├─ theme/         colors / spacing / typography / elevation
├─ components/    Yeniden kullanılabilir UI kiti
├─ screens/       10 ekran
└─ navigation/    Root stack + özel bottom tab bar
tests/              Vitest — saf mantık (değerleme, eskime, enflasyon, katalog, biçim)
```

### Servisler

Her servis bir arayüz (`I…Service`) ve bir mock implementasyon olarak tanımlıdır; gerçek
implementasyona geçmek için yalnızca export edilen örneği değiştirmek yeterlidir.

| Servis | Sorumluluk | Not |
| --- | --- | --- |
| `MetalPriceService` | Altın/gümüş gram fiyatı | Gerçek API iskeleti hazır, **şu an demo tablo** |
| `ValuationService` | 3 senaryolu değerleme + portföy özeti | Üç fiyatlama modu (aşağıda) |
| `AuthService` | Yerel kayıt + "insan mısın" sorusu | Sunucu yok, e-posta yok, şifre yok |
| `ReminderService` | Bayat fiyat tespiti + bildirim | Kapatılamaz, sıklığı ayarlanır |
| `RankService` | Opt-in, kohort bazlı sıralama | Sunucu yok; kohort uygulamanın kendi cetveli |
| `SubscriptionService` | Abonelik + geri yükleme | Gerçek Play Billing; mağaza/ürün yoksa demo mağaza |
| `PrivacyService` | Tercihler, veri envanteri, tüm veriyi silme | Şifreleme stub'ı |
| `AdService` | Reklam alanı | Bedavada kapanmaz, premium'da açılmaz |

### Katalog ve fiyatlama

Her ürün türü `src/catalog/` altında kendi **sorularını** ve **fiyatlama modunu** taşır.
Yeni bir tür eklemek için yeni ekran yazmak gerekmez; `DynamicForm` alanları kendisi basar.

| Mod | Kimler | Nasıl hesaplanır |
| --- | --- | --- |
| `metal` | Altın, gümüş | saf gram × gram fiyatı × piyasa çarpanı |
| `quote` | Döviz, kripto | miktar × birim fiyat |
| `manualSale` | Pırlanta, ev, arsa, dükkân | kullanıcı güncel değeri girer, 3 senaryo türetilir |
| `manual3` | Araç, elektronik, hobi, diğer | kullanıcı üç fiyatı da kendi girer |

### Premium = otomatik fiyat + reklamsız, o kadar

Premium'un verdiği iki şey var, üçüncüsü yok:

1. Altın, gümüş, döviz ve kripto fiyatları piyasadan kendiliğinden güncellenir.
2. Reklam çıkmaz.

Varlık sayısı sınırı, kilitli sıralama detayı, "değerleme geçmişi", "rapor" gibi maddeler
kaldırıldı: ikisi hiç yazılmamıştı ama satılıyordu, ikisi de bedava kullanıcıyı kısıtlıyordu.
Ücretsiz sürümde istediğin kadar kalem eklenir, sıralamadaki dilim herkese açıktır.

`metal` ve `quote` otomatik güncellenebilir, **ama yalnızca premium üyede**.
Ücretsiz kademede piyasa hiç çağrılmaz; kullanıcının en son girdiği değer kullanılır.
Hiç girmemişse **alış fiyatına** düşer ve bunu açıkça yazar — sıfır göstermek yanlış olurdu.

### Alım alım kâr/zarar

Bir varlığın birden fazla **alımı** olabilir: geçen ay 10 gram, bugün 5 gram daha.
Detay ekranındaki "Yeni alım ekle" ile eklenir; varlığın miktarı alımlarının toplamıdır.
Kâr/zarar üç katta gösterilir ve üçü de aynı satırlardan toplanır:

| Kat | Nerede | Ne yazar |
| --- | --- | --- |
| Alım | Varlık detayı | o gün alınanın maliyeti, bugünkü değeri, kârı ve oranı |
| Varlık | Varlık detayı | alımlarının toplamı |
| Kategori | Karnem → "Neyden ne kazandın?" | altından, araçtan, kriptodan toplam ne kazanıldığı |

Kurallar (`src/services/gains.ts`):

- Bugünkü değer alımlara **miktarlarıyla orantılı** bölünür (bugünkü birim fiyat hepsi için
  aynı). Tahminle değerlenen kalemde her alım kendi tarihinden ayrı hesaplanır.
- Maliyeti bilinmeyen alım **sıfır sayılmaz**: kârı `null`'dır, toplamlara girmez, kaç alımın
  hesap dışı kaldığı ekranda yazar.
- Değeri hesaplanamayan varlığa "hepsi zarar" denmez.
- Alış tarihi `2024`, `03.2024` ya da `15.03.2024` yazılabilir (`src/utils/date.ts`).
- Miktar değişince kullanıcının elle girdiği güncel değer aynı birim fiyattan ölçeklenir.

### Akıllı ürün ekleme

Kullanıcı bir fişi, faturayı ya da ekran görüntüsünü verir (galeriden seçer, fotoğrafını
çeker ya da yazısını yapıştırır); uygulama **ne aldığını, kategorisini, adını, miktarını,
alış tarihini ve ödenen tutarı** çıkarıp ekleme formunu dolu açar.

| Adım | Nerede | Ne olur |
| --- | --- | --- |
| Yazıyı oku | `src/ocr/reader.native.ts` | Cihaz üstü okuyucu (Android ML Kit, iOS Vision) |
| Anlamlandır | `src/services/SmartAddParser.ts` | Kural tabanlı; sunucu ya da yapay zekâ servisi yok |
| Göster | `SmartAddScreen` | "Bulduklarımız" — bulunan ve bulunamayan alanlar ayrı ayrı |
| Onayla | `AddAssetScreen` / `AddLotScreen` | Form dolu açılır; kullanıcı düzeltir, "Ekle" der |

Sözler:

- **Görsel telefondan çıkmaz ve saklanmaz.** Okuma cihazın üzerinde yapılır; geriye yalnızca
  metin kalır, o da kaydedilmez.
- **Kendiliğinden hiçbir şey eklenmez.** Çıkan şey taslaktır; kayıt yalnızca formdaki düğmeyle olur.
- **Bulunamayan alan uydurulmaz.** Boş kalır ve ekranda "bulamadık" yazar. Birim fiyat
  "ödenen" diye sunulmaz, verilen nakit "toplam" sayılmaz, tarih yoksa bugün yazılmaz.
- Aynı şeyden zaten varsa (ör. Bitcoin) yeni kalem yerine **o kayda alım olarak** eklenebilir.

İyi okunanlar düzenli ekranlardır (kripto/döviz alımı, uygulama sipariş ekranı). Kasa
fişinde tarih ve toplam genelde bulunur, ürün adı çoğu zaman tahmindir. Tutar lira değilse
(USDT ile alım) çevrilmez, kullanıcıya sorulur. Yazı okuma modeli uygulamanın
içinde gelir, internet ya da Play Hizmetleri gerektirmez (`plugins/withMlKitOcr.js`).

### Fiyat kaynakları

Canlı besleme varsayılan olarak **açıktır** (`USE_LIVE_FEED`). Her varlık türü için bir
yedekleme zinciri vardır; bir uç düşerse sıradaki denenir, hepsi düşerse referans tabloya
inilir ve değer `isLive: false` ile işaretlenir — uygulama çalışmaya devam eder, ama
canlılık iddiasında bulunmaz.

| Varlık | Zincir |
| --- | --- |
| Altın / gümüş | Truncgil → Gramhane → demo tablo |
| Ziynet sikkeler | Truncgil → Gramhane → gram aritmetiği |
| Eski/yeni tarihli sikkeler | **Gramhane → Truncgil** (sıra ters; o ayrımı yalnızca Gramhane veriyor) |
| Döviz | Truncgil → Gramhane → TCMB resmî → demo tablo |
| Kripto | CoinGecko → demo tablo |

Uçların hepsi ücretsiz ve anahtarsızdır. Gramhane'nin v2'si anahtar ister; anahtar
`EXPO_PUBLIC_GRAMHANE_KEY` ile verilir (bkz. `.env.example`), verilmezse v1 kullanılır.

İki not:

- **TCMB yalnızca native'de çalışır.** CORS başlığı göndermediği için tarayıcıda
  engellenir; zincirde bu yüzden sonda durur.
- **Ölçek koruması.** Bir uç bir kuru referans değerin 25 katından uzak verirse o değer
  reddedilip sıradaki uca geçilir. Truncgil'in yeni kurunu 100 kat küçük vermesi böyle
  yakalandı.

**Altın modeli.** Ziynet altınlarında sabit saf ağırlık (tam 6,608 g; çeyrek onun 1/4'ü),
işçilikli takıda `gram × ayar milyemi`. Ayar milyemleri sektör standardıdır
(22 ayar = 0,916). Sikkelerde darphane primi çarpan olarak eklenir (çeyrek ×1,06),
işçilikli takıda satarken işçiliğin tamamı geri alınamadığı için geri dönüş oranı
uygulanır (bilezik ×0,95). Eski tarih sikkeler ×1,02.

> **Marka/model listesi neden yok?** Araç, kamera, telefon için sahibinden benzeri bir
> model veritabanı tutmak ciddi bir veri işi. Uydurma bir "önerilen fiyat" göstermektense
> bu kalemlerde üç fiyatı kullanıcıya sorduk.

Güven skoru bileşiktir: `kaynak güvenilirliği × 0.7 + veri eksiksizliği × 0.3`, ardından
elle girilen değerin bayatlığına göre ceza ve `[0.05, 0.92]` aralığına sıkıştırma.
**Skor asla 1'e ulaşmaz.**

### Fiyat hatırlatması

Altın ve gümüş otomatik güncellenir. Diğer her şeyin fiyatını kullanıcı girdiği için
bayatlar; `ReminderService` süresi geçenleri bulur, yerel bildirim planlar ve ana ekranda
şerit gösterir. **Hatırlatma kapatılamaz**, yalnızca sıklığı seçilir (haftalık → 3 aylık,
varsayılan aylık). Bildirim izni yoksa uygulama içi şerit yine çıkar.

### Bilinmeyen maliyet

Bir varlığın partilerinden **herhangi biri** maliyetsizse toplam maliyet iddia edilmez
(`acquisitionCost: null`) ve kâr/zarar hesaplanmaz. Portföy düzeyinde bu varlıklar
`unknownCostAssetCount` ile sayılır ve kullanıcıya açıkça bildirilir.

---

## Privacy-first mimari

- Tüm varlık ve belge verisi **cihazda** `EncryptedLocalStore` içinde tutulur.
- Kayıt bilgileri (ad, doğum yılı, meslek) cihazda tutulur; e-posta, şifre ve hesap yok.
- Maden fiyatı sorgusu yalnızca `{ metal, currency }` taşır — neyin var bilgisi gitmez.
- Sıralama açıkken bile **hiçbir şey gönderilmez** — sunucu yok. Çevrimiçi olursa gidecek
  payload `{ pseudonymId, normalValueBucket, cohort }` ile sınırlıdır; ham değer bile
  gitmez, kova etiketine indirgenir. Ekran bunu bu sözlerle yazar.
- Reklam isteği yalnızca `{ slot, locale }` taşır; finansal veriyle hedefleme yapılmaz.
- Ayarlar → *Verin nerede duruyor?* bölümü bu payload'ları kullanıcıya **birebir gösterir**.
- Ayarlar → *Tüm yerel verimi sil* tek adımda geri alınamaz silme yapar.

> **Not:** `storage.ts` içindeki katman **şifreleme değildir** — sabit bir anahtarla XOR,
> yani yalnızca düz metin okumayı zorlaştıran bir örtmedir ve kriptografik güvence
> sağlamaz. Sınıf adı `EncryptedLocalStore` olsa da yaptığı iş budur. Uygulama bunu kullanıcıdan gizlemez — Ayarlar ekranındaki
> Şifreleme kartı stub olduğunu açıkça yazar. Üretimde platform keystore + AES-GCM gelir.

## Sıralama (opt-in)

- Varsayılan **kapalı**; onboarding'de yaş kapısından **ayrı** bir rıza olarak sorulur.
- Yalnızca **Normal Satış** değeri kullanılır.
- Takma kimlik rıza anında cihazda üretilir; rıza geri alınınca silinir.
- Sonuç **kohort bazlı ve maskelidir**; kesin sıra numarası verilmez.
- Kohort, KAPAMETRE'nin **kendi değer cetvelidir** — kullanıcılardan toplanmış bir dağılım
  değil. Bu yüzden sonuç "insanların üst %25'i" demez, "aralığın %25'i" der ve ekranda
  ortada bir yarış olmadığı yazar. (Eskiden "ligde 10.000+ katılımcı var" yazıyordu;
  öyle bir kitle hiç olmadığı için kaldırıldı.)
- **Kullanıcı listesi, profil, takip veya mesajlaşma yoktur.**

---

## Karne sistemi

Ana ekranın kahramanı, toplam Normal Satış değerine göre kesilen karne:

| Eşik | Karne |
| --- | --- |
| 0 ₺ | 🕳️ Cepte delik var |
| 25.000 ₺ | 🙂 İdare eder |
| 150.000 ₺ | 😌 Fena değilmişsin |
| 750.000 ₺ | 😎 Adamın malı var |
| 3.000.000 ₺ | 🤑 Kodaman |
| 15.000.000 ₺ | 👑 Efsane |

Sıralama kohortları da aynı dille adlandırılır: *Fakir ama gururlu · Yavaş yavaş toparlıyor ·
Hali vakti yerinde · Kodamanlar ligi.*

## Kutlamalar

Yeni bir şey eklendiğinde konfetili bir kutlama ekranı çıkar — *"Allah bereket versin! Malına
mal kattın yine."* Mesaj rastgele seçilir ama **eklenen şeyin değerine göre** üç havuzdan
birinden gelir; 3.000 ₺'lik bir kaleme "yuh artık, sen bu işi ciddiye almışsın" demek komik
değil, sahte olur. Değer hesaplanamadıysa ayrı bir ton kullanılır ve yalandan övülmez.

Düzenlemede kutlama çıkmaz — yeni bir şey kazanılmadı.

## Ekranlar

| # | Ekran | İçerik |
| --- | --- | --- |
| 1 | Onboarding | KAPA açılımı, 3 tanıtım adımı, sıralama rızası |
| 2 | Kayıt | Ad, doğum yılı, aramalı meslek listesi, "insan mısın" sorusu |
| 3 | Karnem (Home) | Karne, toplam, "… liralık adamsın", paylaş, kategori kâr/zararı, hatırlatma şeridi |
| 4 | Mal Varlığım | Filtre, arama, sıralama, kalem başına ve toplam kâr/zarar |
| 5 | Ekleme | 3 adım: türü ara → türe özel sorular → fiyat · sonunda kutlama |
| 5b | Akıllı ekleme | Fiş, fatura ya da ekran görüntüsünden taslak · form dolu açılır, kullanıcı onaylar |
| 6 | Varlık detayı | 3 değer, güven + kaynak, bilgiler, alım alım kâr/zarar, değeri güncelle |
| 6b | Alım ekle/düzelt | Miktar, tarih, ödenen para; alım silme |
| 7 | Paylaşım | 9:16 story kartı (1080×1920) · "sadece toplam" ya da "mal varlığıyla" |
| 8 | Sıralama | Maskeli sıralama (herkese açık), gönderilen veri şeffaflığı |
| 9 | Paywall | Play fiyatları (yoksa yer tutucu + uyarı), satın alma, geri yükleme |
| 10 | Ayarlar | Hesap, hatırlatma sıklığı, gizlilik, veri silme |

E-posta doğrulama ekranı **yoktur**: uygulama e-posta sormuyor, bu yüzden doğrulayacak
bir şey de yok. Fotoğraf tabanlı envanter de yoktur: uygulama eşyalarının fotoğrafını
tutmaz. Akıllı ekleme bir görseli yalnızca **okur** ve bırakır (aşağıya bakınız).

Her ekran **loading skeleton, empty state, error state ve offline** durumlarını taşır.
Çevrimdışı davranış Ayarlar → Demo bölümünden simüle edilebilir.

## Tasarım sistemi

Açık ama **sıcak** — soğuk beyaz "bankacı" paleti yerine lila-beyaz zemin, beyaz kartlar
ve okunabilirliği ölçülmüş vurgular. Vurgu renkleri gözle değil hesapla seçildi: hepsi
WCAG AA (≥4.5:1) sınırını hem kartta hem zeminde geçiyor.

| Rol | Renk | Kontrast (kart · zemin) |
| --- | --- | --- |
| Zemin | `#F4EFF9` | — |
| Kart | `#FFFFFF` · gömülü yüzey `#F1ECF7` | — |
| Para yeşili | `#077A54` | 5,36:1 · 4,73:1 |
| Sikke sarısı | `#8F5C06` | 5,67:1 · 5,01:1 |
| Kırmızı | `#D12747` | 5,13:1 · 4,54:1 |
| Mor | `#6D28D9` | 7,10:1 · 6,28:1 |
| Metin | `#2A1B40` (mor-siyah) | 13,9:1 · 12,4:1 |

Üstüne yazı gelmeyen yerler (grafik dilimleri, ilerleme çubukları) için ayrı bir **canlı**
kademe var — `greenVivid` / `goldVivid` / `redVivid` / `purpleVivid`. Kontrast derdi
olmadığı için orada renk daha parlak kalabiliyor.

Uygulamada **`src/theme/` dışında ham hex yoktur**; 34 dosya token tüketir, palet
değişikliği tek dosyadan her yere yayılır.

**Yazı tipi:** başlıklar Baloo 2 (tombul, yuvarlak, oyuncu), gövde Nunito. İkisi de Türkçe
karakterleri tam destekler. Özel yazı tipinde `fontWeight` çalışmadığı için kalınlık her yerde
aile değiştirilerek veriliyor.

**Şekil dili:** 8px boşluk sistemi, 20–32 köşe yarıçapı, hap şeklinde butonlar, 44px minimum
dokunma alanı.

**Kabartma:** `src/theme/elevation.ts` üç kademe verir (`sm` · `md` · `lg`) ve her kademe
üç platformu ayrı ayrı kurar — iOS `shadow*`, Android `elevation`, web `boxShadow`.
Üçü de gerekli: React Native Web `elevation`'ı yok sayar, `dist-offline` çıktısı da
gerçek bir teslimat. Kartlar `md`, öne çıkan kart `lg`, butonlar `sm` taşır; basılı
butonda gölge sıfırlanıp düğme 1px aşağı iner.

**İkonlar:** yapısal her ikon vektördür (Ionicons) — bölüm başlıkları, kategori rozetleri,
ekleme ızgarası, sekme çubuğu. Kategori rengi ve ikonu `CATEGORY_TONE` / `CATEGORY_ICON`
ile tek yerden gelir, böylece altın ekleme ızgarasında sarı, listede mor görünemez. Emoji
yalnızca **anlatımın kendisi olduğu** yerde kaldı: karne kademesi, boş ekranlar, onboarding
ve kalem bazlı tür rozetleri. Ürün fotoğrafı yoktur.

Senaryo renk kodlaması sabittir: Hızlı = mercan, Normal = yeşil, Tok = sarı. Grafik dilimleri
ayrı bir palet sırası kullanır, böylece yan yana iki benzer ton düşmez.

---

## Doğrulama

```bash
npm run check                          # typecheck + lint + test, üçü arka arkaya
npm run typecheck                      # tsc --noEmit — temiz
npm run lint                           # eslint (hata yok; uyarılar React Compiler kuralları)
npm test                               # vitest run — 79 test
npx expo export --platform android     # Metro bundle — başarılı
```

Testler saf mantığı hedefliyor, ekran değil: değerleme senaryo sıralaması, güven skoru,
eskime eğrileri, TÜFE zincirlemesi, katalog bütünlüğü ve Türkçe sayı/biçim ayrıştırma.
Katalog testleri yapısal: her türün miktar alanı gerçekten sayıya çevrilebiliyor mu,
her kategorinin ikonu ve tonu var mı — yeni tür eklerken sessizce bozulan şeyler bunlar.

Tüm akışlar (onboarding → karne → liste → detay → varlık ekleme/kaydetme → **kutlama ekranı**
→ sıralama rızası → paywall satın alma) web export üzerinde headless tarayıcıda uçtan uca
çalıştırılarak doğrulanmıştır; konsol hatası üretmez.

## Sınırlar

- Fiyatlar canlıdır, ama uçlar düşerse demo referans tabloya inilir; hangi değerin
  canlı olduğu ekranda kaynak etiketiyle yazar.
- Satın alma Google Play'den geçer; Play'e ulaşılamayan ortamda (web, Play'siz cihaz) demo
  mağazaya düşer ve ekranda öyle yazar. Sunucu tarafı makbuz doğrulaması yoktur.
- Paylaşım sistem paylaşım penceresinden geçer: Instagram seçilip "Hikâye"ye basılır.
  Instagram'a doğrudan story olarak gönderen tek dokunuşluk düğme yoktur (Facebook uygulama
  kimliği ve yerel modül ister). Kartta kalem adı yazmaz; "mal varlığıyla" kategori kategori gösterir.
- Şifreleme katmanı stub'dır (yukarıya bakınız).
