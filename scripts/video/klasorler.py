"""pazarlama/video-fikirleri.md içindeki her reklam için "sosyal medya/" altında
bir klasör ve içinde senaryo.md üretir. Videosu olanlar üst klasörde, olmayanlar
"bekleyenler/" içinde durur. Var olan videolara dokunmaz."""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / "pazarlama" / "video-fikirleri.md"
OUT = ROOT / "sosyal medya"
TR = str.maketrans("çğıöşüÇĞİÖŞÜâîû", "cgiosuCGIOSUaiu")


def slug(title):
    s = title.translate(TR).lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def main():
    text = SRC.read_text(encoding="utf-8")
    blocks = re.findall(r"^\*\*([YI]-\d\d) · (.+?)\*\* · (.+?)\n((?:- \*\*.+\n(?:  .+\n)*)+)", text, flags=re.M)
    for vid, title, meta, body in blocks:
        name = f"{vid}-{slug(title)}"
        folder = OUT / name if (OUT / name).exists() else OUT / "bekleyenler" / name
        folder.mkdir(parents=True, exist_ok=True)
        kind = "Yapay zekâ / ekran kaydı reklamı" if vid.startswith("Y") else "Influencer reklamı"
        (folder / "senaryo.md").write_text(
            f"# {vid} · {title}\n\n{kind} · {meta}\n\n{body}\n"
            "Kaynak: `pazarlama/video-fikirleri.md`. Reklam kalıbı (ilk 3 saniyede marka, alt şerit,\n"
            "kapanış kartı, tek istek: indir) o belgenin 1. bölümündedir.\n",
            encoding="utf-8",
        )
    print(len(blocks), "klasör")


if __name__ == "__main__":
    main()
