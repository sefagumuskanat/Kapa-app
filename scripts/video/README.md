# Reklam videosu üretim hattı

`sosyal medya/` altındaki videolar buradan çıkar. Kamera, yapay zekâ görseli ya
da seslendirme kullanılmaz: uygulamanın kendi web derlemesi bir telefon
çerçevesinin içinde açılır, senaryo uygulamayı gerçekten kullanır ve ekran kare
kare kaydedilir. Videodaki her rakam uygulamanın o an hesapladığı rakamdır.

## Çalıştırma

```bash
# 1. Uygulamanın web derlemesi (bir kez; uygulama değişince yeniden)
CI=1 npx expo export --platform web --output-dir /tmp/kapa-web
npx http-server /tmp/kapa-web -p 8123 -s -c-1 &

# 2. Bir video
KAPA_WEB_DIR=/tmp/kapa-web npm run video -- Y-02
```

Çıktı: `sosyal medya/<klasör>/<klasör>.mp4` (1080×1920, 30 kare/sn, H.264 + AAC)
ve aynı adla `-kapak.jpg`. Gerekenler: `ffmpeg`, Playwright + Chromium, Python 3
ile `numpy`.

## Dosyalar

| Dosya | İşi |
| --- | --- |
| `stage/index.html` | Sahne: telefon çerçevesi, kanca katmanı, altyazı, sabit "KAPAMETRE · Ücretsiz indir" şeridi, dokunma halkası, vurgu çerçevesi, altın yağmuru, kapanış kartı |
| `studio.cjs` | Kayıt: sahte saat, kare kare ekran görüntüsü, ffmpeg'e aktarım, ses izinin eklenmesi |
| `flows.cjs` | Ortak akışlar: kalem ekleme, kanca + satış cümlesi, çağrı + kapanış, karneyi okuma |
| `sfx.py` | Dokunma, tuş, şıngırtı gibi ses efektlerini üretir (konuşma ve müzik yok) |
| `render.cjs` | Bir senaryoyu önce prova eder (rakamları öğrenmek için), sonra kayda alır |
| `videos/Y-xx.cjs` | Her videonun senaryosu |
| `klasorler.py` | `pazarlama/video-fikirleri.md` içindeki 46 reklam için klasör ve `senaryo.md` üretir |
| `dizin.py` | `sosyal medya/README.md` dizinini klasörlerin güncel hâlinden yeniden yazar |

## Nasıl çalışıyor

- Tarayıcının saati sahteyle değiştirilir; her kare için tam 1/30 saniye
  ilerletilir. Kayıt bilgisayarın hızından bağımsızdır, takılma olmaz.
- Hızlandırılmış bölümlerde (`speed`) uygulama aynı süreyi yaşar, karelerin bir
  kısmı atılır; yani gerçek bir hızlandırılmış kayıttır.
- Kancadaki rakamlar (ör. "… liralık adamım") provadan alınır; kayıtta farklı
  çıkarsa `render.cjs` uyarı yazar.

## Kurallar

- Uygulamanın göstermediği bir şey altyazıya yazılmaz. Tahmin olan rakamın
  tahmin olduğu, Premium'a bağlı olanın Premium olduğu ekranda yazar.
- Deneme derlemesine özgü şeyler kadraja girmez: deneme mağazası yazısı,
  örnek liste düğmesi, tarayıcı uyarıları.
- Erişim kodu hiçbir senaryoda, hiçbir karede yer almaz.
