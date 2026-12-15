# KAPAMETRE — kurumsal kimlik

Tek sayfalık özet: [`kimlik-sayfasi.png`](kimlik-sayfasi.png)

## Ad ve yazılış

| Nerede | Nasıl yazılır |
|---|---|
| Logo, uygulama başlığı, paylaşım kartı | **K.A.P.A. METRE** (noktalar altın) |
| Düz metin: mağaza adı, cümle içi, bildirim | **KAPAMETRE** |
| Slogan | Kaç paralık adamsın? |
| Açılım | KAPA = "Kaç Paralık Adam" |

Noktalar KAPA'nın bir kısaltma olduğunu söyler; logoda her zaman bulunur.

## Logo

- **Arma:** 60 çentikli kadran halkası içinde "K". Saat 1 yönündeki üçgen ibre
  ucudur: ölçüm yapıldı. Halka aynı zamanda sikke kenarıdır.
- **Sade arma:** 72 pikselin altında çentikler okunmaz; çift halka + K kullanılır.
- **Yazı logosu:** Fraunces Medium, büyük harf, aralıklı.
- **Kilitlemeler:** yatay (arma solda) ve dikey (arma üstte), açık ve koyu zemin için.

Dosyalar `brand/logo/` (SVG, yazılar yola çevrilmiş) ve `brand/png/` içinde:

| Dosya | Kullanım |
|---|---|
| `arma-altin` | Açık zeminde arma |
| `arma-altin-murekkep` | Koyu zeminli arma (simge) |
| `arma-murekkep`, `arma-fildisi` | Tek renk baskı |
| `arma-sade-*` | Küçük boy |
| `yazi-acik`, `yazi-koyu`, `yazi-tek-renk` | Yalnızca yazı |
| `logo-yatay-*`, `logo-dikey-*` | Arma + yazı + slogan |

## Renk

| Ad | Değer | Rol |
|---|---|---|
| Mürekkep | `#14120F` | Koyu zemin, ana düğme, simge zemini |
| Fildişi | `#F5F1E8` | Ana zemin |
| Kâğıt | `#FFFDF9` | Kart |
| Altın | `#B8935A` | Tek vurgu: çizgi, arma, nokta |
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

Simge her zaman mürekkep zemin üstünde altın armadır; simgede yazı olmaz.

## Ses tonu

Görünüş ciddi, laf şakacı. Samimi, esprili, "sen" diye konuşan bir dil.
Banka, yatırım danışmanı ya da borsa gibi konuşulmaz ve öyle görünülmez.

## Yapma

- Armayı döndürme, esnetme, gölge ya da parlama ekleme.
- Noktaları kaldırma; tek renk baskı dışında harflerle aynı renge boyama.
- Altının yanına ikinci bir parlak vurgu rengi koyma.
- Armanın çevresinde halka kalınlığının dört katından az boşluk bırakma.

## Yeniden üretmek

Logonun tek kaynağı `scripts/brand/generate.py`'dir.

```
pip install fonttools
python3 scripts/brand/generate.py     # SVG'ler + src/theme/brandMark.ts
node scripts/brand/rasterize.cjs      # PNG'ler (Playwright gerekir)
```
