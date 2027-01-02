# Google Play mağaza metni

Play Console › Mağaza girişi alanlarına yapıştırılacak metinler.

## Uygulama adı (en fazla 30 karakter)

```
KAPAMETRE: Kaç Paralık Adamsın
```

## Kısa açıklama (en fazla 80 karakter)

```
Neyin var, yaz; kaç para eder biz söyleyelim. Altın, araba, telefon, kripto…
```

## Tam açıklama (en fazla 4000 karakter)

```
Kaç paralık adamsın?

KAPAMETRE, elindekileri yazıp toplamda kaç para ettiğini gösteren eğlenceli bir karnedir. KAPA, "Kaç Paralık Adam"ın kısaltması.

NEYİN VAR, YAZ
Altın, döviz, kripto, araba, telefon, bilgisayar, saat, yüzük, bisiklet, koltuk takımı… Aklına ne geliyorsa. Fotoğraf çekmek zorunda değilsin, iki kelimeyle yaz geç.

ÜÇ AYRI FİYAT
Pazarlıkla satılan her şeyin (araba, telefon, ev…) üç değeri var:
• Hızlı satış: acil para lazımsa
• Normal satış: olağan şartlarda satarsan
• Tok satıcı: alıcıyı beklemeye niyetliysen
Karnendeki ana rakam normal satış değeridir. Altın, döviz ve kriptoda piyasa fiyatı belli; orada tek fiyat görürsün.

KÂR MI ETTİN, ZARAR MI?
Ne zaman, kaça aldığını yaz; her alımın bugüne kadar ne kazandırdığını ayrı ayrı gör. Geçen ay aldığın altınla bugün aldığın altın karışmaz.

AKILLI EKLEME
Fişin, faturanın ya da satın alma ekranının görüntüsünü ver; ürünü, tarihi ve fiyatı senin için doldursun. Son sözü sen söylersin: düzelt, sonra ekle. Görsel telefonundan çıkmaz ve saklanmaz.

DÜŞMAN ÇATLAT
Karneni tek dokunuşla story boyutunda paylaş. İstersen yalnızca toplamı, istersen mal varlığının dökümünü göster.

HER KALEMİN KENDİ KUTLAMASI
Altın eklersen altın yağar. Gerisini sen keşfet.

GİZLİLİK
• Hesap sunucusu yok: yazdıkların telefonunda kalır.
• E-posta, telefon numarası ya da şifre istemiyoruz.
• Tek dokunuşla her şeyi silebilirsin.

PREMIUM
• Altın, döviz ve kripto fiyatları otomatik güncellenir.
• Reklam yok.

ÖNEMLİ
KAPAMETRE bir banka, yatırım danışmanı ya da alım satım platformu değildir. Gösterilen rakamlar tahmindir, yatırım tavsiyesi değildir. Eğlence ve kişisel takip içindir.
```

## Görseller

| Alan | Dosya |
|---|---|
| Uygulama simgesi (512×512) | `brand/store/play-simge-512.png` |
| Öne çıkan görsel (1024×500) | `brand/store/play-one-cikan-1024x500.png` |
| Telefon ekran görüntüleri (1080×1920, 6 adet) | `store/ekran-goruntuleri/01…06` |

Ekran görüntülerini yeniden üretmek için: `scripts/store/shots.cjs` ve
`scripts/store/compose.cjs` (dosyaların başında nasıl çalıştırılacağı yazar).

## Sürüm notu (1.3.2)

```
• 1 milyon liraya çok yakın toplamlar artık "1000 bin" değil, "1 milyon" diye yazıyor.
• İlk seviyenin yazısı düzeltildi.
```

## Sürüm notu (1.3.1)

```
• Altın, gümüş, döviz ve kriptoda artık tek fiyat var: piyasa fiyatı neyse o.
• Araba, ev, telefon gibi pazarlıkla satılanlarda üç fiyat duruyor.
```

## Sürüm notu (1.3.0)

```
İlk test sürümü.
• Yeni görünüm: fildişi, mürekkep ve altın.
• Yeni logo ve uygulama simgesi.
• Eklediğin kaleme göre kutlama: altın eklersen altın yağar.
• Fiş ve ekran görüntüsünden akıllı ekleme.
• Alım bazında kâr/zarar.
```
