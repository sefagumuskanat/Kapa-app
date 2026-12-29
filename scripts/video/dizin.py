""""sosyal medya/README.md" dizinini klasörlerin güncel hâlinden yeniden yazar."""
import pathlib
import urllib.parse

ROOT = pathlib.Path(__file__).resolve().parents[2] / "sosyal medya"
INFLUENCER = "Influencer çekecek; brif `pazarlama/video-fikirleri.md` 6. bölümde"
WHY = {
    "Y-05": "Uygulamanın mağaza sayfası herkese açılınca telefondan çekilecek",
    "Y-07": "Uygulamada ekleme sesi yok; ses eklenmeden çekilmez",
    "Y-16": "Fiş okuma yalnızca telefonda çalışıyor; telefondan ekran kaydı gerekiyor",
    "Y-17": "Ekran görüntüsü okuma yalnızca telefonda çalışıyor; telefondan ekran kaydı gerekiyor",
}


def main():
    ready, wait = [], []
    for d in sorted(p for p in ROOT.iterdir() if p.is_dir() and p.name != "bekleyenler"):
        t = (d / "baslik-ve-aciklama.txt").read_text(encoding="utf-8").splitlines()
        dur = t[1].split("(")[1].split(")")[0]
        stores = "App Store + Google Play" if "App Store ve Google Play" in "\n".join(t) else "Google Play"
        title = t[4].replace("|", "\\|")
        ready.append(f"| {d.name[:4]} | [{d.name}]({urllib.parse.quote(d.name)}/) | {dur} | {stores} | {title} |")
    for d in sorted((ROOT / "bekleyenler").iterdir()):
        title = (d / "senaryo.md").read_text(encoding="utf-8").splitlines()[0].split(" · ", 1)[1]
        vid = d.name[:4]
        wait.append(f"| {vid} | {title} | {WHY.get(vid, INFLUENCER)} |")
    nl = "\n"
    (ROOT / "README.md").write_text(f"""# KAPAMETRE sosyal medya videoları

Hazır {len(ready)} videonun her biri kendi klasöründe. Bir klasörde şunlar var:

| Dosya | Ne |
| --- | --- |
| `<ad>.mp4` | Video: 1080×1920 (9:16), 30 kare/sn; Reels, TikTok ve Shorts'a doğrudan yüklenir |
| `<ad>-kapak.jpg` | Kapak görseli |
| `baslik-ve-aciklama.txt` | Başlık, açıklama, etiketler, sabitlenmiş yorum ve videoya özel mağaza bağlantısı; kopyalayıp yapıştırmak için |
| `senaryo.md` | Videonun senaryosu (kanca, uygulama sahnesi, satış cümlesi, çağrı) |

Videosu henüz üretilmemiş {len(wait)} reklamın senaryoları `bekleyenler/` içinde.

## Hazır videolar

"Mağaza" sütunu videonun içinde hangi mağazaların anıldığını gösterir.

| No | Klasör | Süre | Mağaza | Başlık |
| --- | --- | --- | --- | --- |
{nl.join(ready)}

## Yüklerken

- Bir video, içinde anılan mağazaların **hepsinde** uygulama yayında olmadan
  yayınlanmaz. "App Store + Google Play" yazanlar App Store'a çıkışı bekler;
  "Google Play" yazanlar Play'de herkese açılınca yayınlanabilir.
- Açıklamadaki bağlantı cümlesi için profile mağaza bağlantısını koy. YouTube
  Shorts'ta bağlantıyı sabitlenmiş yoruma ve açıklamaya yapıştır.
- Her videonun bağlantısı ayrı; hangi videonun kaç indirme getirdiği Play
  Console'da kampanya adıyla (Y-02, Y-06 …) görünür.
- Videolarda yalnızca ses efekti var, konuşma ve müzik yok. Müziği yüklerken
  platformun kendi kütüphanesinden ekleyebilirsin.
- Altın videolarında (Y-02, Y-14, Y-15) fiyatın kendiliğinden gelmesi Premium
  özelliğidir; videoda ve açıklamada yazıyor.
- Y-20'deki cevap balonları ve Y-11'deki üç satıcı canlandırmadır.
- Rakamlar kayıt günündeki fiyatlarla hesaplandı. Aradan uzun zaman geçerse
  videoyu yeniden üretmek daha doğru olur: `scripts/video/README.md`.

## Bekleyenler

| No | Video | Eksik olan |
| --- | --- | --- |
{nl.join(wait)}
""", encoding="utf-8")
    print(len(ready), "hazır,", len(wait), "bekleyen")


if __name__ == "__main__":
    main()
