#!/usr/bin/env python3
"""
KAPAMETRE kurumsal kimlik üreticisi.

Logonun bütün vektör hâllerini (arma, yazı logosu, kilitlemeler) ve uygulama
içinde kullanılan arma yolunu TEK kaynaktan üretir. Harfler Fraunces'ten
alınıp yola (path) çevrilir; SVG'ler yazı tipi kurulu olmayan yerde de aynı
görünür.

Çalıştırma (depo kökünden):
    pip install fonttools
    python3 scripts/brand/generate.py
    node scripts/brand/rasterize.cjs        # PNG'ler (Playwright gerekir)

Çıktı:
    brand/logo/*.svg                 vektör logolar
    src/theme/brandMark.ts           uygulama içi arma (react-native-svg)
"""
from __future__ import annotations

import math
import os

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FONTS = os.path.join(ROOT, "node_modules", "@expo-google-fonts", "fraunces")
OUT = os.path.join(ROOT, "brand", "logo")

# Tema ile aynı değerler (src/theme/colors.ts).
INK = "#14120F"
IVORY = "#F5F1E8"
ON_INK = "#F3EBDD"
GOLD_ON_INK = "#D1B27A"
GOLD = "#B8935A"
GOLD_TEXT = "#7A5A1E"
TEXT = "#17140F"

BOX = 512  # armanın çizim kutusu
C = BOX / 2


def load(weight: str) -> TTFont:
    return TTFont(os.path.join(FONTS, weight, f"Fraunces_{weight}.ttf"))


MEDIUM = load("500Medium")


def n(value: float) -> str:
    """Kısa ondalık: dosyalar okunur kalsın."""
    return f"{value:.2f}".rstrip("0").rstrip(".")


def text_paths(font: TTFont, text: str, size: float, tracking: float = 0.0):
    """Metni yola çevirir. Dönen yol (0,0) taban çizgisinin solundan başlar."""
    glyphs = font.getGlyphSet()
    cmap = font.getBestCmap()
    scale = size / font["head"].unitsPerEm
    pen = SVGPathPen(glyphs, ntos=n)
    x = 0.0
    for index, char in enumerate(text):
        name = cmap[ord(char)]
        glyph = glyphs[name]
        glyph.draw(TransformPen(pen, (scale, 0, 0, -scale, x, 0)))
        x += glyph.width * scale
        if index < len(text) - 1:
            x += tracking * size
    return pen.getCommands(), x


def glyph_centered(font: TTFont, char: str, height: float, cx: float, cy: float) -> str:
    """Tek harfi, sınır kutusu (cx, cy) merkezine gelecek şekilde yola çevirir."""
    glyphs = font.getGlyphSet()
    name = font.getBestCmap()[ord(char)]
    bounds = BoundsPen(glyphs)
    glyphs[name].draw(bounds)
    x0, y0, x1, y1 = bounds.bounds
    scale = height / (y1 - y0)
    tx = cx - (x0 + x1) / 2 * scale
    ty = cy + (y0 + y1) / 2 * scale
    pen = SVGPathPen(glyphs, ntos=n)
    glyphs[name].draw(TransformPen(pen, (scale, 0, 0, -scale, tx, ty)))
    return pen.getCommands()


# ---------------------------------------------------------------- arma ----

# Kadran: dış halka, 60 çentik (her 5'incisi uzun), iç ince halka, ortada K.
# Saat 1 yönündeki çentiğin yerinde bir ibre ucu durur: "ölçüm yapılmış" demek.
R_OUTER = 236
R_TICK_OUT = 221
R_TICK_MINOR = 207
R_TICK_MAJOR = 200
R_INNER = 186
POINTER_INDEX = 5  # 60 çentikte 5. = saat 1
K_HEIGHT = 172

K_PATH = glyph_centered(MEDIUM, "K", K_HEIGHT, C, C)


def polar(radius: float, index: int, offset_deg: float = 0.0):
    angle = math.radians(index * 6 + offset_deg - 90)
    return C + radius * math.cos(angle), C + radius * math.sin(angle)


def ticks_path(major: bool) -> str:
    parts = []
    for index in range(60):
        if index == POINTER_INDEX:
            continue
        if (index % 5 == 0) != major:
            continue
        x1, y1 = polar(R_TICK_MAJOR if major else R_TICK_MINOR, index)
        x2, y2 = polar(R_TICK_OUT, index)
        parts.append(f"M{n(x1)} {n(y1)}L{n(x2)} {n(y2)}")
    return "".join(parts)


def pointer_path() -> str:
    tip = polar(R_INNER + 6, POINTER_INDEX)
    left = polar(R_TICK_OUT + 3, POINTER_INDEX, -3.4)
    right = polar(R_TICK_OUT + 3, POINTER_INDEX, 3.4)
    return f"M{n(tip[0])} {n(tip[1])}L{n(left[0])} {n(left[1])}L{n(right[0])} {n(right[1])}Z"


TICKS_MINOR = ticks_path(False)
TICKS_MAJOR = ticks_path(True)
POINTER = pointer_path()


def mark_body(ring: str, letter: str, detail: bool = True) -> str:
    """Armanın iç SVG'si (512 kutuda). `detail=False`: küçük boy için sade hâl."""
    if not detail:
        return (
            f'<circle cx="{n(C)}" cy="{n(C)}" r="232" fill="none" stroke="{ring}" stroke-width="16"/>'
            f'<circle cx="{n(C)}" cy="{n(C)}" r="204" fill="none" stroke="{ring}" stroke-width="5" opacity="0.7"/>'
            f'<path d="{glyph_centered(MEDIUM, "K", 196, C, C)}" fill="{letter}"/>'
        )
    return (
        f'<circle cx="{n(C)}" cy="{n(C)}" r="{R_OUTER}" fill="none" stroke="{ring}" stroke-width="8"/>'
        f'<path d="{TICKS_MINOR}" stroke="{ring}" stroke-width="2.6" stroke-linecap="round" opacity="0.75"/>'
        f'<path d="{TICKS_MAJOR}" stroke="{ring}" stroke-width="4.4" stroke-linecap="round"/>'
        f'<path d="{POINTER}" fill="{ring}"/>'
        f'<circle cx="{n(C)}" cy="{n(C)}" r="{R_INNER}" fill="none" stroke="{ring}" stroke-width="2.6"/>'
        f'<path d="{K_PATH}" fill="{letter}"/>'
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

WORD_SIZE = 120
WORD_TRACKING = 0.15
WORD_CAP = MEDIUM["OS/2"].sCapHeight / MEDIUM["head"].unitsPerEm * WORD_SIZE

# "K.A.P.A. METRE": KAPA bir kısaltma (Kaç Paralık Adam), noktalar bunu söyler.
# Noktalar harf değil daire: boyu, yeri ve rengi yazı tipinden bağımsız.
DOT_RADIUS = WORD_SIZE * 0.058
DOT_BEFORE = WORD_SIZE * 0.08
DOT_AFTER = WORD_SIZE * 0.17
WORD_GAP = WORD_SIZE * 0.46


def build_word():
    """Harf yolu, nokta merkezleri (x listesi) ve toplam genişlik."""
    glyphs = MEDIUM.getGlyphSet()
    cmap = MEDIUM.getBestCmap()
    scale = WORD_SIZE / MEDIUM["head"].unitsPerEm
    pen = SVGPathPen(glyphs, ntos=n)
    dots = []
    x = 0.0
    for char in "KAPA":
        glyph = glyphs[cmap[ord(char)]]
        glyph.draw(TransformPen(pen, (scale, 0, 0, -scale, x, 0)))
        x += glyph.width * scale + DOT_BEFORE
        dots.append(x + DOT_RADIUS)
        x += DOT_RADIUS * 2 + DOT_AFTER
    x += WORD_GAP - DOT_AFTER
    tail = "METRE"
    for index, char in enumerate(tail):
        glyph = glyphs[cmap[ord(char)]]
        glyph.draw(TransformPen(pen, (scale, 0, 0, -scale, x, 0)))
        x += glyph.width * scale
        if index < len(tail) - 1:
            x += WORD_TRACKING * WORD_SIZE
    return pen.getCommands(), dots, x


WORD_PATH, WORD_DOTS, WORD_WIDTH = build_word()

TAG_SIZE = 46
TAG_PATH, TAG_WIDTH = text_paths(MEDIUM, "Kaç paralık adamsın?", TAG_SIZE, 0.01)


def word_body(x: float, baseline: float, color: str, dot: str) -> str:
    circles = "".join(
        f'<circle cx="{n(x + cx)}" cy="{n(baseline - DOT_RADIUS)}" r="{n(DOT_RADIUS)}" fill="{dot}"/>'
        for cx in WORD_DOTS
    )
    return f'<path transform="translate({n(x)} {n(baseline)})" d="{WORD_PATH}" fill="{color}"/>{circles}'


def wordmark(color: str, dot: str, pad: float = 24) -> str:
    width = WORD_WIDTH + pad * 2
    height = WORD_CAP + pad * 2
    return svg(width, height, word_body(pad, pad + WORD_CAP, color, dot))


def lockup_horizontal(ring: str, letter: str, word: str, tag: str, background: str | None = None) -> str:
    pad = 48
    mark = 300
    gap = 56
    text_x = pad + mark + gap
    width = text_x + WORD_WIDTH + pad
    height = mark + pad * 2
    block = WORD_CAP + 34 + TAG_SIZE * 0.7
    top = pad + (mark - block) / 2
    body = (
        f'<g transform="translate({pad} {pad}) scale({n(mark / BOX)})">{mark_body(ring, letter)}</g>'
        f"{word_body(text_x, top + WORD_CAP, word, ring)}"
        f'<path transform="translate({n(text_x + 4)} {n(top + WORD_CAP + 34 + TAG_SIZE * 0.7)})" d="{TAG_PATH}" fill="{tag}"/>'
    )
    return svg(width, height, body, background)


def lockup_stacked(ring: str, letter: str, word: str, tag: str, background: str | None = None) -> str:
    pad = 64
    mark = 420
    width = max(WORD_WIDTH, mark) + pad * 2
    word_y = pad + mark + 84 + WORD_CAP
    tag_y = word_y + 40 + TAG_SIZE * 0.7
    height = tag_y + pad
    body = (
        f'<g transform="translate({n((width - mark) / 2)} {pad}) scale({n(mark / BOX)})">{mark_body(ring, letter)}</g>'
        f"{word_body((width - WORD_WIDTH) / 2, word_y, word, ring)}"
        f'<path transform="translate({n((width - TAG_WIDTH) / 2)} {n(tag_y)})" d="{TAG_PATH}" fill="{tag}"/>'
    )
    return svg(width, height, body, background)


def main() -> None:
    # Arma: üç renk hâli + küçük boy için sade hâl.
    write("arma-altin-murekkep.svg", svg(BOX, BOX, mark_body(GOLD_ON_INK, ON_INK), INK))
    write("arma-altin.svg", svg(BOX, BOX, mark_body(GOLD, TEXT)))
    write("arma-murekkep.svg", svg(BOX, BOX, mark_body(TEXT, TEXT)))
    write("arma-fildisi.svg", svg(BOX, BOX, mark_body(ON_INK, ON_INK)))
    write("arma-sade-altin.svg", svg(BOX, BOX, mark_body(GOLD, TEXT, detail=False)))
    write("arma-sade-altin-murekkep.svg", svg(BOX, BOX, mark_body(GOLD_ON_INK, ON_INK, detail=False), INK))

    write("yazi-acik.svg", wordmark(TEXT, GOLD))
    write("yazi-koyu.svg", wordmark(ON_INK, GOLD_ON_INK))
    write("yazi-tek-renk.svg", wordmark(TEXT, TEXT))

    write("logo-yatay-acik.svg", lockup_horizontal(GOLD, TEXT, TEXT, GOLD_TEXT))
    write("logo-yatay-koyu.svg", lockup_horizontal(GOLD_ON_INK, ON_INK, ON_INK, GOLD_ON_INK, INK))
    write("logo-dikey-acik.svg", lockup_stacked(GOLD, TEXT, TEXT, GOLD_TEXT))
    write("logo-dikey-koyu.svg", lockup_stacked(GOLD_ON_INK, ON_INK, ON_INK, GOLD_ON_INK, INK))

    # Uygulama içi arma: aynı yollar react-native-svg ile çizilir.
    target = os.path.join(ROOT, "src", "theme", "brandMark.ts")
    with open(target, "w", encoding="utf-8") as handle:
        handle.write(
            "/**\n"
            " * KAPAMETRE arması — scripts/brand/generate.py tarafından üretilir.\n"
            " * ELLE DÜZENLEME: logoyu değiştirmek için betiği değiştirip yeniden çalıştır.\n"
            " */\n"
            f"export const BRAND_MARK_BOX = {BOX};\n\n"
            "export const BRAND_MARK = {\n"
            f"  outerRadius: {R_OUTER},\n"
            f"  innerRadius: {R_INNER},\n"
            f"  ticksMinor:\n    '{TICKS_MINOR}',\n"
            f"  ticksMajor:\n    '{TICKS_MAJOR}',\n"
            f"  pointer: '{POINTER}',\n"
            f"  letter:\n    '{K_PATH}',\n"
            f"  letterSimple:\n    '{glyph_centered(MEDIUM, 'K', 196, C, C)}',\n"
            "} as const;\n"
        )
    print("yazıldı src/theme/brandMark.ts")


if __name__ == "__main__":
    main()
