import React from 'react';
import { StyleSheet, Text, TextStyle, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { BRAND } from '@/content/vibes';
import { colors, fonts } from '@/theme';
import { BRAND_MARK, BRAND_MARK_BOX } from '@/theme/brandMark';

interface BrandMarkProps {
  size?: number;
  /** Koyu (mürekkep) zeminin üstünde mi duruyor? */
  onInk?: boolean;
}

/**
 * KAPAMETRE arması: kadran halkası içinde "K".
 *
 * Yollar `scripts/brand/generate.py` ile üretilen `theme/brandMark.ts`'ten
 * gelir; uygulama simgesi ve mağaza görselleriyle birebir aynı çizimdir.
 * Yazı tipine bağlı değildir, o yüzden yazı tipleri yüklenmeden de çizilir.
 * 72 pikselin altında çentikler okunmaz; sade hâl (çift halka + K) çizilir.
 */
export function BrandMark({ size = 52, onInk = false }: BrandMarkProps) {
  const ring = onInk ? colors.goldOnInk : colors.goldVivid;
  const letter = onInk ? colors.onInk : colors.text;
  const c = BRAND_MARK_BOX / 2;
  const detailed = size >= 72;

  return (
    <View accessibilityRole="image" accessibilityLabel={BRAND.name}>
      <Svg width={size} height={size} viewBox={`0 0 ${BRAND_MARK_BOX} ${BRAND_MARK_BOX}`}>
        {detailed ? (
          <>
            <Circle cx={c} cy={c} r={BRAND_MARK.outerRadius} fill="none" stroke={ring} strokeWidth={8} />
            <Path d={BRAND_MARK.ticksMinor} stroke={ring} strokeWidth={2.6} strokeLinecap="round" opacity={0.75} />
            <Path d={BRAND_MARK.ticksMajor} stroke={ring} strokeWidth={4.4} strokeLinecap="round" />
            <Path d={BRAND_MARK.pointer} fill={ring} />
            <Circle cx={c} cy={c} r={BRAND_MARK.innerRadius} fill="none" stroke={ring} strokeWidth={2.6} />
            <Path d={BRAND_MARK.letter} fill={letter} />
          </>
        ) : (
          <>
            <Circle cx={c} cy={c} r={232} fill="none" stroke={ring} strokeWidth={16} />
            <Circle cx={c} cy={c} r={204} fill="none" stroke={ring} strokeWidth={5} opacity={0.7} />
            <Path d={BRAND_MARK.letterSimple} fill={letter} />
          </>
        )}
      </Svg>
    </View>
  );
}

interface WordmarkProps {
  /** Harf boyu (punto). */
  size?: number;
  onInk?: boolean;
  /** Tek renk: koyu kartın üstündeki küçük antet gibi yerlerde. */
  color?: string;
  style?: TextStyle;
}

/**
 * Yazı logosu: "K.A.P.A. METRE".
 *
 * KAPA bir kısaltma (Kaç Paralık Adam); aradaki altın noktalar bunu söyler.
 * Ekran okuyucu noktaları tek tek okumasın diye etiket düz marka adıdır.
 */
export function Wordmark({ size = 20, onInk = false, color, style }: WordmarkProps) {
  const ink = color ?? (onInk ? colors.onInk : colors.text);
  const dot = color ?? (onInk ? colors.goldOnInk : colors.goldVivid);
  const parts = BRAND.wordmark.split('.');

  return (
    <Text
      accessibilityLabel={BRAND.name}
      numberOfLines={1}
      style={[
        styles.wordmark,
        { color: ink, fontSize: size, lineHeight: Math.round(size * 1.3), letterSpacing: size * 0.14 },
        style,
      ]}
    >
      {parts.map((part, index) => (
        <React.Fragment key={index}>
          {part}
          {index < parts.length - 1 ? <Text style={{ color: dot }}>.</Text> : null}
        </React.Fragment>
      ))}
    </Text>
  );
}

const styles = StyleSheet.create({
  wordmark: { fontFamily: fonts.display },
});
