#!/usr/bin/env python3
"""
KAPAMETRE kurumsal kimlik üreticisi.

Logonun bütün vektör hâllerini (simge, yazı logosu, birleşik logolar) ve
uygulama içinde çizilen yolları TEK kaynaktan üretir. Harfler Fraunces ve
Inter'den alınıp yola (path) çevrilir; SVG'ler yazı tipi kurulu olmayan yerde
de aynı görünür.

Çalıştırma (depo kökünden):
    pip install fonttools
    python3 scripts/brand/generate.py
    node scripts/brand/rasterize.cjs        # PNG'ler (Playwright gerekir)

Çıktı:
    brand/logo/*.svg                 vektör logolar
    src/theme/brandMark.ts           uygulama içi simge ve yazı (react-native-svg)
"""
from __future__ import annotations

import math
import os

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FONT_ROOT = os.path.join(ROOT, "node_modules", "@expo-google-fonts")
OUT = os.path.join(ROOT, "brand", "logo")

# Tema ile aynı değerler (src/theme/colors.ts).
INK = "#14120F"
ON_INK = "#F3EBDD"
GOLD_ON_INK = "#D1B27A"
GOLD = "#B8935A"
GOLD_TEXT = "#7A5A1E"
TEXT = "#17140F"

BOX = 512  # simgenin çizim kutusu


def load(package: str, family: str, weight: str) -> TTFont:
    return TTFont(os.path.join(FONT_ROOT, package, weight, f"{family}_{weight}.ttf"))


SERIF = load("fraunces", "Fraunces", "500Medium")
SANS = load("inter", "Inter", "600SemiBold")


def n(value: float) -> str:
    """Kısa ondalık: dosyalar okunur kalsın."""
    return f"{value:.2f}".rstrip("0").rstrip(".")


def glyph_of(font: TTFont, char: str):
    glyphs = font.getGlyphSet()
    return glyphs, glyphs[font.getBestCmap()[ord(char)]]


def glyph_bounds(font: TTFont, char: str):
    glyphs, glyph = glyph_of(font, char)
    pen = BoundsPen(glyphs)
    glyph.draw(pen)
    return pen.bounds


def glyph_centered(font: TTFont, char: str, height: float, cx: float, cy: float) -> str:
    """Tek işareti, sınır kutusu (cx, cy) merkezine gelecek şekilde yola çevirir."""
    glyphs, glyph = glyph_of(font, char)
    x0, y0, x1, y1 = glyph_bounds(font, char)
    scale = height / (y1 - y0)
    pen = SVGPathPen(glyphs, ntos=n)
    glyph.draw(TransformPen(pen, (scale, 0, 0, -scale, cx - (x0 + x1) / 2 * scale, cy + (y0 + y1) / 2 * scale)))
    return pen.getCommands()


# --------------------------------------------------------------- simge ----
#
# Kadran: altı açık 270°'lik ölçü yayı ve çentikler; içinde iki satır hâlinde
# marka kısaltması (K.A. üstte, P.A. altta). Skalanın sağ üstündeki kama ibre
# ucudur: ölçüm yapıldı, sonuç iyi.

CX = BOX / 2
CY = 286.0
ARC_R = 206.0
ARC_START = 135.0  # sol alt
ARC_SWEEP = 270.0
TICK_COUNT = 31
TICK_OUT = 184.0
TICK_MINOR_IN = 170.0
TICK_MAJOR_IN = 158.0
POINTER_ANGLE = 310.5  # iki çentiğin arası; tepe 270°


def at(radius: float, angle_deg: float, cx: float = CX, cy: float = CY):
    angle = math.radians(angle_deg)
    return cx + radius * math.cos(angle), cy + radius * math.sin(angle)


def arc_path(radius: float) -> str:
    x1, y1 = at(radius, ARC_START)
    x2, y2 = at(radius, ARC_START + ARC_SWEEP)
    return f"M{n(x1)} {n(y1)}A{n(radius)} {n(radius)} 0 1 1 {n(x2)} {n(y2)}"


def ticks_path(major: bool, inner: float | None = None, outer: float = TICK_OUT) -> str:
    parts = []
    for index in range(TICK_COUNT):
        if (index % 5 == 0) != major:
            continue
        angle = ARC_START + index * ARC_SWEEP / (TICK_COUNT - 1)
        x1, y1 = at(inner if inner is not None else (TICK_MAJOR_IN if major else TICK_MINOR_IN), angle)
        x2, y2 = at(outer, angle)
        parts.append(f"M{n(x1)} {n(y1)}L{n(x2)} {n(y2)}")
    return "".join(parts)


def pointer_path(base: float, tip: float, half_width: float) -> str:
    """İbre ucu: tabanı içeride, sivri ucu skalaya dönük kama."""
    apex = at(tip, POINTER_ANGLE)
    foot = at(base, POINTER_ANGLE)
    dx, dy = at(half_width, POINTER_ANGLE + 90, 0, 0)
    return (
        f"M{n(apex[0])} {n(apex[1])}L{n(foot[0] + dx)} {n(foot[1] + dy)}"
        f"L{n(foot[0] - dx)} {n(foot[1] - dy)}Z"
    )


def monogram(corner_radius: float, center_y: float):
    """
    K.A.
    P.A.

    İki satır aynı genişlikte (harfler solda, son noktalar sağda hizalı); blok,
    köşeleri `corner_radius` yarıçaplı daireye değecek kadar büyütülür.
    """
    upm = SERIF["head"].unitsPerEm
    cap_units = SERIF["OS/2"].sCapHeight
    dot_r, before, after, gap = 0.085, 0.10, 0.20, 0.40  # büyük harf yüksekliği cinsinden

    def advance(char: str) -> float:
        return glyph_of(SERIF, char)[1].width / cap_units

    def natural(pair: str) -> float:
        lsb = glyph_bounds(SERIF, pair[0])[0] / cap_units
        return -lsb + sum(advance(c) + before + dot_r * 2 for c in pair) + after

    width = max(natural("KA"), natural("PA"))
    height = 2 + gap
    cap = corner_radius * 2 / math.hypot(width, height)
    scale = cap / cap_units
    left = CX - width * cap / 2
    top = center_y - height * cap / 2

    pen = SVGPathPen(SERIF.getGlyphSet(), ntos=n)
    dots = []
    for row, pair in enumerate(("KA", "PA")):
        baseline = top + cap + row * (1 + gap) * cap
        extra = (width - natural(pair)) * cap  # dar satırda boşluk iki harfin arasına
        x = left - glyph_bounds(SERIF, pair[0])[0] * scale
        for index, char in enumerate(pair):
            glyph_of(SERIF, char)[1].draw(TransformPen(pen, (scale, 0, 0, -scale, x, baseline)))
            x += (advance(char) + before) * cap
            dots.append((x + dot_r * cap, baseline - dot_r * cap))
            x += (dot_r * 2 + after) * cap + (extra if index == 0 else 0)
    return {"path": pen.getCommands(), "dots": dots, "r": dot_r * cap}


MONO_Y = CY - 4
SYMBOL = {
    "arc": arc_path(ARC_R),
    "ticksMinor": ticks_path(False),
    "ticksMajor": ticks_path(True),
    "pointer": pointer_path(126, 181, 9.5),
    "letters": monogram(124, MONO_Y),
    # Küçük boy ve uygulama simgesi: ince çentikler okunmaz; kalın yay, iri harf.
    "arcBold": arc_path(198),
    "ticksBold": ticks_path(True, 168, 184),
    "pointerBold": pointer_path(144, 186, 13),
    "lettersBold": monogram(150, MONO_Y),
}


def letters_body(mono: dict, letter: str, dot: str) -> str:
    circles = "".join(f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(mono["r"])}" fill="{dot}"/>' for x, y in mono["dots"])
    return f'<path d="{mono["path"]}" fill="{letter}"/>{circles}'


def symbol_body(metal: str, letter: str, detail: bool = True) -> str:
    """Simgenin iç SVG'si (512 kutuda). `detail=False`: küçük boy için sade hâl."""
    if not detail:
        return (
            f'<path d="{SYMBOL["arcBold"]}" fill="none" stroke="{metal}" stroke-width="20" stroke-linecap="round"/>'
            f'<path d="{SYMBOL["pointerBold"]}" fill="{metal}"/>'
            f'{letters_body(SYMBOL["lettersBold"], letter, metal)}'
        )
    return (
        f'<path d="{SYMBOL["arc"]}" fill="none" stroke="{metal}" stroke-width="9" stroke-linecap="round"/>'
        f'<path d="{SYMBOL["ticksMinor"]}" stroke="{metal}" stroke-width="2.8" stroke-linecap="round" opacity="0.75"/>'
        f'<path d="{SYMBOL["ticksMajor"]}" stroke="{metal}" stroke-width="4.6" stroke-linecap="round"/>'
        f'<path d="{SYMBOL["pointer"]}" fill="{metal}"/>'
        f'{letters_body(SYMBOL["letters"], letter, metal)}'
    )


def icon_body(metal: str, letter: str) -> str:
    """Uygulama simgesindeki hâl: kalın yay, yedi çentik, ibre ucu ve iri harfler."""
    return (
        f'<path d="{SYMBOL["arcBold"]}" fill="none" stroke="{metal}" stroke-width="15" stroke-linecap="round"/>'
        f'<path d="{SYMBOL["ticksBold"]}" stroke="{metal}" stroke-width="7" stroke-linecap="round"/>'
        f'<path d="{SYMBOL["pointerBold"]}" fill="{metal}"/>'
        f'{letters_body(SYMBOL["lettersBold"], letter, metal)}'
    )


def coin_body(metal: str, letter: str) -> str:
    """Seçenek B (kullanılmıyor, karşılaştırma için): çentikli sikke içinde ₺."""
    c = BOX / 2
    ticks = "".join(
        "M{} {}L{} {}".format(*map(n, (*at(206, i * 6 - 90, c, c), *at(220, i * 6 - 90, c, c)))) for i in range(60)
    )
    return (
        f'<circle cx="{n(c)}" cy="{n(c)}" r="236" fill="none" stroke="{metal}" stroke-width="8"/>'
        f'<path d="{ticks}" stroke="{metal}" stroke-width="2.8" stroke-linecap="round" opacity="0.8"/>'
        f'<circle cx="{n(c)}" cy="{n(c)}" r="188" fill="none" stroke="{metal}" stroke-width="2.8"/>'
        f'<path d="{glyph_centered(SERIF, "₺", 190, c - 4, c)}" fill="{letter}"/>'
    )


def svg(width: float, height: float, body: str, background: str | None = None) -> str:
    bg = f'<rect width="{n(width)}" height="{n(height)}" fill="{background}"/>' if background else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n(width)} {n(height)}" '
        f'width="{n(width)}" height="{n(height)}" role="img" aria-label="KAPAMETRE">{bg}{body}</svg>\n'
    )


def write(name: str, content: str) -> None:
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as handle:
        handle.write(content)
    print("yazıldı", os.path.join("brand", "logo", name))


# ---------------------------------------------------------- yazı logosu ----
#
#   K.A.P.A.
#   M E T R E
#   KAÇ PARALIK ADAMSIN?
#
# Üç satır da aynı genişlikte (blok). KAPA bir kısaltma (Kaç Paralık Adam);
# altın noktalar bunu söyler, açıklaması en alt satırda durur.

SIZE = 120.0
UPM = SERIF["head"].unitsPerEm
SCALE = SIZE / UPM
CAP = SERIF["OS/2"].sCapHeight * SCALE

# Noktalar harf değil daire: boyu, yeri ve rengi yazı tipinden bağımsız.
DOT_R = SIZE * 0.058
DOT_BEFORE = SIZE * 0.08
DOT_AFTER = SIZE * 0.17
LINE_GAP = CAP * 0.46

TAG_TEXT = "KAÇ PARALIK ADAMSIN?"
TAG_SIZE = 25.0
TAG_GAP = CAP * 0.62
TAG_SCALE = TAG_SIZE / SANS["head"].unitsPerEm
TAG_CAP = SANS["OS/2"].sCapHeight * TAG_SCALE


def line_kapa(pen: SVGPathPen, baseline: float):
    """K.A.P.A. — mürekkep sol kenarı x=0'a oturur. Nokta merkezleri ve sağ kenar döner."""
    x = -glyph_bounds(SERIF, "K")[0] * SCALE
    dots = []
    for char in "KAPA":
        _, glyph = glyph_of(SERIF, char)
        glyph.draw(TransformPen(pen, (SCALE, 0, 0, -SCALE, x, baseline)))
        x += glyph.width * SCALE + DOT_BEFORE
        dots.append(x + DOT_R)
        x += DOT_R * 2 + DOT_AFTER
    return dots, x - DOT_AFTER


def line_justified(pen: SVGPathPen, font: TTFont, text: str, scale: float, baseline: float, width: float) -> None:
    """Metni, mürekkebi 0..width arasını tam dolduracak harf aralığıyla çizer."""
    letters = [char for char in text]
    first_lsb = glyph_bounds(font, letters[0])[0] * scale
    _, last_glyph = glyph_of(font, letters[-1])
    last_rsb = (last_glyph.width - glyph_bounds(font, letters[-1])[2]) * scale
    natural = sum(glyph_of(font, char)[1].width for char in letters) * scale - first_lsb - last_rsb
    tracking = (width - natural) / (len(letters) - 1)
    x = -first_lsb
    for char in letters:
        glyphs, glyph = glyph_of(font, char)
        glyph.draw(TransformPen(pen, (scale, 0, 0, -scale, x, baseline)))
        x += glyph.width * scale + tracking


def build_word():
    glyphs = SERIF.getGlyphSet()
    pen = SVGPathPen(glyphs, ntos=n)
    base1 = CAP
    dots, width = line_kapa(pen, base1)
    base2 = base1 + LINE_GAP + CAP
    line_justified(pen, SERIF, "METRE", SCALE, base2, width)

    tag_pen = SVGPathPen(SANS.getGlyphSet(), ntos=n)
    tag_base = base2 + TAG_GAP + TAG_CAP
    line_justified(tag_pen, SANS, TAG_TEXT, TAG_SCALE, tag_base, width)
    return {
        "path": pen.getCommands(),
        "dots": dots,
        "dotY": base1 - DOT_R,
        "width": width,
        "height": base2,
        "tagline": tag_pen.getCommands(),
        "heightWithTagline": tag_base,
    }


WORD = build_word()


def word_body(x: float, y: float, color: str, dot: str, tag: str | None) -> str:
    circles = "".join(
        f'<circle cx="{n(cx)}" cy="{n(WORD["dotY"])}" r="{n(DOT_R)}" fill="{dot}"/>' for cx in WORD["dots"]
    )
    tagline = f'<path d="{WORD["tagline"]}" fill="{tag}"/>' if tag else ""
    return f'<g transform="translate({n(x)} {n(y)})"><path d="{WORD["path"]}" fill="{color}"/>{circles}{tagline}</g>'


def wordmark(color: str, dot: str, tag: str | None, pad: float = 28) -> str:
    height = WORD["heightWithTagline"] if tag else WORD["height"]
    return svg(WORD["width"] + pad * 2, height + pad * 2, word_body(pad, pad, color, dot, tag))


def lockup_stacked(metal: str, needle: str, word: str, tag: str, background: str | None = None) -> str:
    pad = 72
    symbol = WORD["width"] * 0.9
    width = WORD["width"] + pad * 2
    word_y = pad + symbol * 0.86 + 34
    height = word_y + WORD["heightWithTagline"] + pad
    body = (
        f'<g transform="translate({n((width - symbol) / 2)} {n(pad - symbol * 0.08)}) scale({n(symbol / BOX)})">'
        f"{symbol_body(metal, needle)}</g>"
        f"{word_body(pad, word_y, word, metal, tag)}"
    )
    return svg(width, height, body, background)


def lockup_horizontal(metal: str, needle: str, word: str, tag: str, background: str | None = None) -> str:
    pad = 56
    symbol = WORD["heightWithTagline"] * 1.5
    gap = 64
    height = symbol * 0.86 + pad * 2
    width = pad + symbol + gap + WORD["width"] + pad
    body = (
        f'<g transform="translate({pad} {n(pad - symbol * 0.11)}) scale({n(symbol / BOX)})">{symbol_body(metal, needle)}</g>'
        f"{word_body(pad + symbol + gap, (height - WORD['heightWithTagline']) / 2, word, metal, tag)}"
    )
    return svg(width, height, body, background)


def main() -> None:
    # Simge: renk hâlleri + küçük boy için sade hâl.
    write("simge-koyu.svg", svg(BOX, BOX, symbol_body(GOLD_ON_INK, ON_INK), INK))
    write("simge-acik.svg", svg(BOX, BOX, symbol_body(GOLD, TEXT)))
    write("simge-murekkep.svg", svg(BOX, BOX, symbol_body(TEXT, TEXT)))
    write("simge-fildisi.svg", svg(BOX, BOX, symbol_body(ON_INK, ON_INK)))
    write("simge-sade-acik.svg", svg(BOX, BOX, symbol_body(GOLD, TEXT, detail=False)))
    write("simge-ikon.svg", svg(BOX, BOX, icon_body(GOLD_ON_INK, ON_INK), INK))
    write("simge-sade-koyu.svg", svg(BOX, BOX, symbol_body(GOLD_ON_INK, ON_INK, detail=False), INK))

    # Yazı logosu: sloganlı ve slogansız.
    write("yazi-acik.svg", wordmark(TEXT, GOLD, GOLD_TEXT))
    write("yazi-koyu.svg", wordmark(ON_INK, GOLD_ON_INK, GOLD_ON_INK))
    write("yazi-slogansiz-acik.svg", wordmark(TEXT, GOLD, None))
    write("yazi-slogansiz-koyu.svg", wordmark(ON_INK, GOLD_ON_INK, None))
    write("yazi-tek-renk.svg", wordmark(TEXT, TEXT, TEXT))

    # Birleşik logolar. Ana kullanım dikey olandır.
    write("logo-dikey-acik.svg", lockup_stacked(GOLD, TEXT, TEXT, GOLD_TEXT))
    write("logo-dikey-koyu.svg", lockup_stacked(GOLD_ON_INK, ON_INK, ON_INK, GOLD_ON_INK, INK))
    write("logo-yatay-acik.svg", lockup_horizontal(GOLD, TEXT, TEXT, GOLD_TEXT))
    write("logo-yatay-koyu.svg", lockup_horizontal(GOLD_ON_INK, ON_INK, ON_INK, GOLD_ON_INK, INK))

    # Karşılaştırma için ikinci simge önerisi (logolarda kullanılmıyor).
    os.makedirs(os.path.join(ROOT, "brand", "secenekler"), exist_ok=True)
    with open(os.path.join(ROOT, "brand", "secenekler", "simge-b-sikke.svg"), "w", encoding="utf-8") as handle:
        handle.write(svg(BOX, BOX, coin_body(GOLD_ON_INK, ON_INK), INK))

    # Uygulama içi: aynı yollar react-native-svg ile çizilir.
    def ts_string(value: str) -> str:
        return "'" + value + "'"

    target = os.path.join(ROOT, "src", "theme", "brandMark.ts")
    with open(target, "w", encoding="utf-8") as handle:
        handle.write(
            "/**\n"
            " * KAPAMETRE simgesi ve yazı logosu — scripts/brand/generate.py tarafından üretilir.\n"
            " * ELLE DÜZENLEME: logoyu değiştirmek için betiği değiştirip yeniden çalıştır.\n"
            " */\n"
            f"export const BRAND_SYMBOL_BOX = {BOX};\n\n"
            "export const BRAND_SYMBOL = {\n"
            + "".join(f"  {key}:\n    {ts_string(SYMBOL[key])},\n" for key in ("arc", "ticksMinor", "ticksMajor", "pointer", "arcBold", "pointerBold"))
            + "".join(
                f"  {key}: {{\n    dotRadius: {n(SYMBOL[key]['r'])},\n"
                f"    dots: [{', '.join(f'[{n(x)}, {n(y)}]' for x, y in SYMBOL[key]['dots'])}],\n"
                f"    path:\n      {ts_string(SYMBOL[key]['path'])},\n  }},\n"
                for key in ("letters", "lettersBold")
            )
            + "} as const;\n\n"
            "export const BRAND_WORD = {\n"
            f"  width: {n(WORD['width'])},\n"
            f"  height: {n(WORD['height'])},\n"
            f"  heightWithTagline: {n(WORD['heightWithTagline'])},\n"
            f"  dotRadius: {n(DOT_R)},\n"
            f"  dotY: {n(WORD['dotY'])},\n"
            f"  dots: [{', '.join(n(value) for value in WORD['dots'])}],\n"
            f"  path:\n    {ts_string(WORD['path'])},\n"
            f"  tagline:\n    {ts_string(WORD['tagline'])},\n"
            "} as const;\n"
        )
    print("yazıldı src/theme/brandMark.ts")


if __name__ == "__main__":
    main()
