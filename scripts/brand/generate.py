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
# Kadran: altı açık 270°'lik ölçü yayı, içinde çentikler, yukarı-sağı gösteren
# ibre ve altta ₺. "Metre"nin kendisi: neyin kaç para ettiğini ölçen gösterge.

CX = BOX / 2
CY = 286.0
ARC_R = 206.0
ARC_START = 135.0  # sol alt
ARC_SWEEP = 270.0
TICK_COUNT = 31
TICK_OUT = 184.0
TICK_MINOR_IN = 170.0
TICK_MAJOR_IN = 158.0
NEEDLE_ANGLE = 308.0  # tepe 270°; ibre tepenin 38° sağında
NEEDLE_LENGTH = 150.0
LIRA_HEIGHT = 80.0
LIRA_CY = CY + 112.0


def at(radius: float, angle_deg: float, cx: float = CX, cy: float = CY):
    angle = math.radians(angle_deg)
    return cx + radius * math.cos(angle), cy + radius * math.sin(angle)


def arc_path(radius: float) -> str:
    x1, y1 = at(radius, ARC_START)
    x2, y2 = at(radius, ARC_START + ARC_SWEEP)
    return f"M{n(x1)} {n(y1)}A{n(radius)} {n(radius)} 0 1 1 {n(x2)} {n(y2)}"


def ticks_path(major: bool, inner: float | None = None) -> str:
    parts = []
    for index in range(TICK_COUNT):
        if (index % 5 == 0) != major:
            continue
        angle = ARC_START + index * ARC_SWEEP / (TICK_COUNT - 1)
        x1, y1 = at(inner if inner is not None else (TICK_MAJOR_IN if major else TICK_MINOR_IN), angle)
        x2, y2 = at(TICK_OUT, angle)
        parts.append(f"M{n(x1)} {n(y1)}L{n(x2)} {n(y2)}")
    return "".join(parts)


def needle_path(half_width: float, tail: float) -> str:
    tip = at(NEEDLE_LENGTH, NEEDLE_ANGLE)
    left = at(half_width, NEEDLE_ANGLE - 90)
    right = at(half_width, NEEDLE_ANGLE + 90)
    back = at(tail, NEEDLE_ANGLE + 180)
    return (
        f"M{n(tip[0])} {n(tip[1])}L{n(left[0])} {n(left[1])}"
        f"L{n(back[0])} {n(back[1])}L{n(right[0])} {n(right[1])}Z"
    )


SYMBOL = {
    "arc": arc_path(ARC_R),
    "ticksMinor": ticks_path(False),
    "ticksMajor": ticks_path(True),
    "needle": needle_path(9, 30),
    "lira": glyph_centered(SERIF, "₺", LIRA_HEIGHT, CX, LIRA_CY),
    # Küçük boy: ince çentikler ve ₺ okunmaz; kalın yay, yedi çentik, ibre.
    "arcSimple": arc_path(198),
    "ticksSimple": ticks_path(True, 150),
    "needleSimple": needle_path(15, 34),
    # Uygulama simgesi: 48 pikselde de okunacak kalınlıkta; ₺ duruyor.
    "needleIcon": needle_path(12, 32),
    "liraIcon": glyph_centered(SERIF, "₺", 98, CX, CY + 108),
}


def symbol_body(metal: str, needle: str, detail: bool = True) -> str:
    """Simgenin iç SVG'si (512 kutuda). `detail=False`: küçük boy için sade hâl."""
    if not detail:
        return (
            f'<path d="{SYMBOL["arcSimple"]}" fill="none" stroke="{metal}" stroke-width="22" stroke-linecap="round"/>'
            f'<path d="{SYMBOL["ticksSimple"]}" stroke="{metal}" stroke-width="10" stroke-linecap="round"/>'
            f'<path d="{SYMBOL["needleSimple"]}" fill="{needle}"/>'
            f'<circle cx="{n(CX)}" cy="{n(CY)}" r="26" fill="{metal}"/>'
        )
    return (
        f'<path d="{SYMBOL["arc"]}" fill="none" stroke="{metal}" stroke-width="9" stroke-linecap="round"/>'
        f'<path d="{SYMBOL["ticksMinor"]}" stroke="{metal}" stroke-width="2.8" stroke-linecap="round" opacity="0.75"/>'
        f'<path d="{SYMBOL["ticksMajor"]}" stroke="{metal}" stroke-width="4.6" stroke-linecap="round"/>'
        f'<path d="{SYMBOL["lira"]}" fill="{metal}"/>'
        f'<path d="{SYMBOL["needle"]}" fill="{needle}"/>'
        f'<circle cx="{n(CX)}" cy="{n(CY)}" r="15" fill="{metal}"/>'
        f'<circle cx="{n(CX)}" cy="{n(CY)}" r="4.6" fill="{needle}"/>'
    )


def icon_body(metal: str, needle: str) -> str:
    """Uygulama simgesindeki hâl: kalın yay, yedi çentik, ibre ve ₺."""
    return (
        f'<path d="{SYMBOL["arcSimple"]}" fill="none" stroke="{metal}" stroke-width="16" stroke-linecap="round"/>'
        f'<path d="{SYMBOL["ticksSimple"]}" stroke="{metal}" stroke-width="8" stroke-linecap="round"/>'
        f'<path d="{SYMBOL["liraIcon"]}" fill="{metal}"/>'
        f'<path d="{SYMBOL["needleIcon"]}" fill="{needle}"/>'
        f'<circle cx="{n(CX)}" cy="{n(CY)}" r="21" fill="{metal}"/>'
        f'<circle cx="{n(CX)}" cy="{n(CY)}" r="6" fill="{needle}"/>'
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
            f"  cx: {n(CX)},\n"
            f"  cy: {n(CY)},\n"
            + "".join(f"  {key}:\n    {ts_string(value)},\n" for key, value in SYMBOL.items() if not key.endswith("Icon"))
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
