import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { BRAND } from '@/content/vibes';
import { colors } from '@/theme';
import { BRAND_SYMBOL, BRAND_SYMBOL_BOX, BRAND_WORD } from '@/theme/brandMark';

interface BrandMarkProps {
  size?: number;
  /** Koyu (mürekkep) zeminin üstünde mi duruyor? */
  onInk?: boolean;
}

/**
 * KAPAMETRE simgesi: ölçü kadranının içinde iki satır "K.A. / P.A.".
 *
 * Yollar `scripts/brand/generate.py` ile üretilen `theme/brandMark.ts`'ten
 * gelir; uygulama simgesi ve mağaza görselleriyle birebir aynı çizimdir.
 * Yazı tipine bağlı değildir, o yüzden yazı tipleri yüklenmeden de çizilir.
 * 72 pikselin altında ince çentikler okunmaz; kalın yaylı, iri harfli hâl çizilir.
 */
export function BrandMark({ size = 52, onInk = false }: BrandMarkProps) {
  const metal = onInk ? colors.goldOnInk : colors.goldVivid;
  const letter = onInk ? colors.onInk : colors.text;
  const detailed = size >= 72;
  const mono = detailed ? BRAND_SYMBOL.letters : BRAND_SYMBOL.lettersBold;

  return (
    <View accessibilityRole="image" accessibilityLabel={BRAND.name}>
      <Svg width={size} height={size} viewBox={`0 0 ${BRAND_SYMBOL_BOX} ${BRAND_SYMBOL_BOX}`}>
        {detailed ? (
          <>
            <Path d={BRAND_SYMBOL.arc} fill="none" stroke={metal} strokeWidth={9} strokeLinecap="round" />
            <Path d={BRAND_SYMBOL.ticksMinor} stroke={metal} strokeWidth={2.8} strokeLinecap="round" opacity={0.75} />
            <Path d={BRAND_SYMBOL.ticksMajor} stroke={metal} strokeWidth={4.6} strokeLinecap="round" />
            <Path d={BRAND_SYMBOL.pointer} fill={metal} />
          </>
        ) : (
          <>
            <Path d={BRAND_SYMBOL.arcBold} fill="none" stroke={metal} strokeWidth={20} strokeLinecap="round" />
            <Path d={BRAND_SYMBOL.pointerBold} fill={metal} />
          </>
        )}
        <Path d={mono.path} fill={letter} />
        {mono.dots.map(([x, y]) => (
          <Circle key={`${x}-${y}`} cx={x} cy={y} r={mono.dotRadius} fill={metal} />
        ))}
      </Svg>
    </View>
  );
}

interface WordmarkProps {
  /** Bloğun genişliği (piksel); yükseklik orana göre çıkar. */
  width?: number;
  onInk?: boolean;
  /** En alt satır: "KAÇ PARALIK ADAMSIN?". Dar yerlerde (≈200 px altı) okunmaz, kapat. */
  tagline?: boolean;
  /** Tek renk: noktalar ve slogan da bu renge boyanır. */
  color?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Yazı logosu, alt alta:
 *
 *     K.A.P.A.
 *     M E T R E
 *     KAÇ PARALIK ADAMSIN?
 *
 * KAPA bir kısaltma (Kaç Paralık Adam); altın noktalar bunu söyler, açıklaması
 * en altta durur. Harfler yol olarak çizilir: üç satır her ekranda aynı
 * genişlikte kalır ve yazı tipi yüklenmeden de doğru görünür. Ekran okuyucu
 * noktaları tek tek okumasın diye etiket düz marka adıdır.
 */
export function Wordmark({ width = 120, onInk = false, tagline = false, color, style }: WordmarkProps) {
  const ink = color ?? (onInk ? colors.onInk : colors.text);
  const dot = color ?? (onInk ? colors.goldOnInk : colors.goldVivid);
  const tag = color ?? (onInk ? colors.goldOnInk : colors.gold);
  const boxHeight = tagline ? BRAND_WORD.heightWithTagline : BRAND_WORD.height;
  // Noktalar ve harf çıkıntıları kutunun kenarında kırpılmasın.
  const pad = 4;

  return (
    <View accessibilityRole="image" accessibilityLabel={BRAND.name} style={style}>
      <Svg
        width={width}
        height={(width * (boxHeight + pad * 2)) / (BRAND_WORD.width + pad * 2)}
        viewBox={`${-pad} ${-pad} ${BRAND_WORD.width + pad * 2} ${boxHeight + pad * 2}`}
      >
        <Path d={BRAND_WORD.path} fill={ink} />
        {BRAND_WORD.dots.map((x) => (
          <Circle key={x} cx={x} cy={BRAND_WORD.dotY} r={BRAND_WORD.dotRadius} fill={dot} />
        ))}
        {tagline ? <Path d={BRAND_WORD.tagline} fill={tag} /> : null}
      </Svg>
    </View>
  );
}
