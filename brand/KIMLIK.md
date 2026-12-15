# KAPAMETRE — kurumsal kimlik

Tek sayfalık özet: [`kimlik-sayfasi.png`](kimlik-sayfasi.png)

## Ad ve yazılış

| Nerede | Nasıl yazılır |
|---|---|
| Logo, uygulama başlığı, paylaşım kartı | **K.A.P.A.** üstte, **METRE** altta (noktalar altın) |
| Düz metin: mağaza adı, cümle içi, bildirim | **KAPAMETRE** |
| Logonun en alt satırı (açıklama) | KAÇ PARALIK ADAMSIN? |
| Açılım | KAPA = "Kaç Paralık Adam" |

Noktalar KAPA'nın bir kısaltma olduğunu söyler; logoda her zaman bulunur.

## Logo

Logo alt alta dizilir ve hep bu sırayla kullanılır:

```
   (simge)
  K.A.P.A.
  M E T R E
  KAÇ PARALIK ADAMSIN?
```

- **Simge (kadran):** altı açık 270°'lik ölçü yayı ve çentikler; içinde iki
  satır hâlinde **K.A.** (üstte) ve **P.A.** (altta). Sağ üstteki kama ibre
  ucudur. Harfler mürekkep / fildişi, yay, çentikler ve noktalar altın.
- **Sade simge:** 72 pikselin altında ince çentikler okunmaz; kalın yay ve
  iri harfler kullanılır.
- **İkon hâli:** uygulama simgesinde kalın yaylı, yedi çentikli, iri harfli
  hâl (`simge-ikon`).
- **Yazı logosu:** Fraunces Medium, büyük harf. Üç satır aynı genişliktedir
  (blok): "K.A.P.A.", "METRE", açıklama (Inter SemiBold, aralıklı).
- **Slogansız hâl:** blok 200 pikselden dar olduğunda en alt satır okunmaz;
  yalnızca iki satır kullanılır (uygulama başlığı, paylaşım kartı anteti).
- **Yatay hâl:** simge solda, yazı bloğu (yine alt alta) sağda. Yalnızca
  yüksekliğin dar olduğu yerlerde.

Dosyalar `brand/logo/` (SVG, yazılar yola çevrilmiş) ve `brand/png/` içinde:

| Dosya | Kullanım |
|---|---|
| `logo-dikey-acik`, `logo-dikey-koyu` | **Ana logo**: simge + yazı + açıklama |
| `logo-yatay-acik`, `logo-yatay-koyu` | Dar yükseklik |
| `yazi-acik`, `yazi-koyu`, `yazi-tek-renk` | Yalnızca yazı (açıklamalı) |
| `yazi-slogansiz-acik`, `yazi-slogansiz-koyu` | Yalnızca yazı, küçük boy |
| `simge-acik`, `simge-koyu` | Simge, açık / koyu zemin |
| `simge-murekkep`, `simge-fildisi` | Tek renk baskı |
| `simge-sade-*` | Küçük boy |
| `simge-ikon` | Uygulama simgesi |

`brand/secenekler/` kullanılmayan önerileri tutar (karşılaştırma için).

## Renk

| Ad | Değer | Rol |
|---|---|---|
| Mürekkep | `#14120F` | Koyu zemin, ana düğme, simge zemini |
| Fildişi | `#F5F1E8` | Ana zemin |
| Kâğıt | `#FFFDF9` | Kart |
| Altın | `#B8935A` | Tek vurgu: çizgi, simge, nokta |
| Açık altın | `#D1B27A` | Koyu zeminde altın |
| Koyu altın | `#7A5A1E` | Açık zeminde altın renkli yazı (AA geçer) |
| Zümrüt | `#1E5B45` | Yalnızca kâr |
| Bordo | `#8E2B2B` | Yalnızca zarar ve uyarı |

Kaynak: `src/theme/colors.ts`.

## Yazı tipi

- **Fraunces** (500, 600): başlıklar, rakamlar, logo.
- **Inter** (400, 500, 600): gövde, etiket, düğme.

İkisi de SIL Open Font License ile serbest. Kaynak: `src/theme/typography.ts`.

## Uygulama simgesi ve mağaza

| Dosya | Ne |
|---|---|
| `assets/icon.png` | Ana simge (1024) |
| `assets/adaptive-icon.png` | Android uyarlanabilir simge, ön katman |
| `assets/adaptive-icon-mono.png` | Android temalı (tek renk) simge |
| `assets/splash.png` | Açılış görseli |
| `brand/store/play-simge-512.png` | Play Store simgesi |
| `brand/store/play-one-cikan-1024x500.png` | Play Store öne çıkan görsel |

Simge her zaman mürekkep zemin üstünde altın kadran ve fildişi harflerdir; K.A. / P.A. dışında yazı olmaz.

## Ses tonu

Görünüş ciddi, laf şakacı. Samimi, esprili, "sen" diye konuşan bir dil.
Banka, yatırım danışmanı ya da borsa gibi konuşulmaz ve öyle görünülmez.

## Yapma

- Simgeyi döndürme, esnetme, gölge ya da parlama ekleme; harfleri kadranın dışına taşıma.
- KAPA ile METRE'yi tek satıra dizme; satır sırasını değiştirme.
- Noktaları kaldırma; tek renk baskı dışında harflerle aynı renge boyama.
- Altının yanına ikinci bir parlak vurgu rengi koyma.
- Logonun çevresinde bir "K" harfi yüksekliğinden az boşluk bırakma.

## Yeniden üretmek

Logonun tek kaynağı `scripts/brand/generate.py`'dir.

```
pip install fonttools
python3 scripts/brand/generate.py     # SVG'ler + src/theme/brandMark.ts
node scripts/brand/rasterize.cjs      # PNG'ler (Playwright gerekir)
```
