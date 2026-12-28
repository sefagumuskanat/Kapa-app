# Play Console kurulum formları — cevaplar

Kapalı testi başlatmadan önce Play Console "Uygulamanızın kurulumunu
tamamlayın" listesindeki her adım doldurulmalı. Aşağıdaki cevaplar uygulamanın
bugünkü hâline göredir (sürüm 1.3.1). Uygulama değişirse bu sayfa da
güncellenmeli: buradaki her satır Google'a verilen bir beyandır.

## 1. Gizlilik politikası

Herkese açık bir adres gerekir. Metin: `store/gizlilik-politikasi.md`.
Depo herkese açık olduğu için dosyanın GitHub adresi kullanılabilir; kalıcı
bir alan adına taşınırsa adres Play Console'da güncellenir.

## 2. Oturum açma bilgileri (uygulama erişimi)

Soru: "Uygulamanızda kısıtlanmış bölümler var mı?" — **Evet.**
Form, abonelikle açılan bölümleri de kısıtlı sayıyor; KAPAMETRE'de premium
abonelik var. (Giriş bilgisi yok: kullanıcı adı, şifre, hesap yok.)

Play'in şartı: incelemeci premium dahil her şeye ücretsiz erişebilmeli; deneme
süresi kullanamaz, satın alamaz. Bunun için uygulamada **erişim kodu** var:
Ayarlar › "Bedava sürümdesin" › "Kodum var". Kod tutarsa premium o telefonda
açılır, ödeme alınmaz.

Kodun kendisi bu depoda YOK (depo herkese açık); yalnızca Play Console'daki
bu beyanda ve geliştiricinin bilgisayarında durur. Uygulamada kodun tuzlanmış
özeti var (`src/config/access.ts`).

Formda:
- Ad: `Premium access code (no login)`
- Kullanıcı adı / şifre: boş (giriş yok). Kod "Diğer bilgiler" alanına yazılır.
- "Bu bilgiler premium dahil tüm özelliklere tam erişim sağlar" kutusu işaretli.

İncelemeciye yazılacak açıklama (İngilizce olmalı; `<KOD>` yerine gerçek kod):

```
No login exists. First launch: tap "Boş ver, geç", then "Kayıt olalım"; enter any name and birth year, solve the sum, pick a profession, tap "Başlayalım". All screens are open.
Only paid content: Premium (auto price updates, no ads). Unlock free: "Ayarlar" tab > "Bedava sürümdesin" > scroll down > "Kodum var" > enter code > "Kodu kullan". No payment is made.
Access code: <KOD>
```

Alan en fazla 500 karakter alıyor; metin buna göre kısa tutuldu.

## 3. Reklam

**Evet, uygulamada reklam var** (Google AdMob; ücretsiz sürümde).

## 4. İçerik derecelendirme anketi

- Kategori: yardımcı uygulama / araç (oyun değil).
- Şiddet, cinsellik, küfür, uyuşturucu, kumar, korku: **yok**.
- Kullanıcılar birbiriyle iletişim kurabiliyor mu / içerik paylaşabiliyor mu:
  **hayır** (paylaşım, telefonun kendi paylaşım menüsüyle dışarıya yapılır).
- Konum paylaşımı: **hayır**.
- Dijital satın alma: **evet** (abonelik).

## 5. Hedef kitle

**18 yaş ve üzeri.**
(Uygulamanın kendi yaş sınırı 13'tür; ama reklam ve para konusu nedeniyle
mağaza hedef kitlesi yetişkin seçilmeli. Çocuklara yönelik değildir.)

## 6. Veri güvenliği

Uygulamanın kendisi veri toplamaz: kayıt bilgileri ve varlık listesi yalnızca
cihazda tutulur (Play tanımına göre "toplanan veri" sayılmaz). Beyan edilmesi
gereken tek kalem reklam SDK'sıdır (Google Mobile Ads).

- Uygulama kullanıcı verisi topluyor ya da paylaşıyor mu? **Evet** (reklam SDK'sı).
- Aktarım sırasında şifreleniyor mu? **Evet.**
- Kullanıcı verilerinin silinmesini isteyebiliyor mu? Sunucuda veri yok;
  cihazdaki veri uygulama içinden silinir.

Google Mobile Ads SDK'sı için beyan edilecek veri türleri — **doldurmadan önce
Google'ın güncel AdMob veri beyanı rehberiyle karşılaştır**, liste Google
tarafından zaman zaman değişiyor:

| Veri türü | Toplanıyor | Paylaşılıyor | Amaç |
|---|---|---|---|
| Yaklaşık konum (IP'den) | Evet | Evet | Reklam, analiz, sahtecilik önleme |
| Cihaz ya da diğer kimlikler | Evet | Evet | Reklam, analiz, sahtecilik önleme |
| Uygulama işlemleri (etkileşimler) | Evet | Evet | Reklam, analiz, sahtecilik önleme |
| Kilitlenme günlükleri | Evet | Evet | Reklam, analiz, sahtecilik önleme |
| Teşhisler (performans verisi) | Evet | Evet | Reklam, analiz, sahtecilik önleme |

Hepsi için: isteğe bağlı değil (ücretsiz sürümde), kullanıcı hesabıyla
ilişkilendirilmez.

Ad, doğum yılı, meslek, varlık listesi, fotoğraflar: **toplanmıyor**
(cihazdan çıkmaz).

## 7. Resmî kurum uygulamaları

**Hayır.**

## 8. Finans ile ilgili özellikler

**"Uygulamam hiçbir finansal özellik sunmuyor."**
KAPAMETRE banka, kredi, ödeme, yatırım ya da kripto alım satım hizmeti vermez;
yalnızca kullanıcının yazdığı eşyalar için tahmini değer gösterir.

## 9. Sağlık

**Sağlık özelliği yok.**

## 10. Tüccar durumu

Hesap sahibinin kendi beyanıdır (ticari / ticari değil). Hesap sahibi doldurur.

## 11. Kategori ve iletişim bilgileri

- Uygulama türü: **Uygulama**
- Kategori: **Araçlar** (Finans seçilmemeli: finans hizmeti sunulmuyor ve o
  kategori ek beyan ister.)
- İletişim e-postası: hesap sahibinin vereceği adres (mağaza sayfasında
  herkese görünür).

## 12. Mağaza girişi

Metinler ve görseller: `store/magaza-metni.md`.

## Kapalı test (12 test kullanıcısı, 14 gün)

Bu geliştirici hesabında üretime çıkmadan önce en az 12 kişinin 14 gün
boyunca kayıtlı kaldığı bir kapalı test şart. Dahili test bu şartı karşılamaz.

1. Kapalı test kanalı oluşturulur.
2. Ülke / bölge: test kullanıcılarının bulunduğu ülkeler seçilmeli. Test
   hizmeti dış kaynaksa (ör. TesterPass) kullanıcılar Türkiye dışında
   olabilir; hizmet aksini söylemiyorsa **tüm ülkeler** seçilir.
3. Test kullanıcıları: hizmetin verdiği e-posta listesi ya da Google Grubu
   adresi eklenir.
4. Sürüm oluşturulur (`KAPAMETRE-1.3.1.aab`), sürüm notu yapıştırılır.
5. Sürüm incelenmek üzere Google'a gönderilir.
6. Google onayladıktan sonra katılım bağlantısı test hizmetine verilir.
   Onaydan önce bağlantı çalışmaz.
7. 12 kişi kaydolduktan sonra 14 gün dolunca "Üretime başvur" açılır.
