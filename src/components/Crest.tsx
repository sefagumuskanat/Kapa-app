import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';

import { colors, fonts, radius } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

interface CrestProps {
  /** Çap. 56 ve üstünde iç içe ikinci bir ince halka çizilir. */
  size?: number;
  icon?: IconName;
  /** İçerik dosyalarından gelen emoji; çizgi ikona çevrilir. */
  emoji?: string;
  /** İkon yerine serif yazı: Roma rakamı ya da marka harfi. */
  text?: string;
  /** Koyu (mürekkep) zeminin üstünde mi duruyor? */
  onInk?: boolean;
  /** Uyarı durumları için bordo. */
  tone?: 'gold' | 'red' | 'muted';
  /** İkon rengini ezer (altın / gümüş sikke gibi kendi rengini taşıyanlar için). */
  iconColor?: string;
  style?: ViewStyle;
}

/**
 * Arma: ince altın halka içinde tek bir çizgi ikon ya da serif harf.
 *
 * Uygulamada emoji olarak duran her şeyin (karne yüzü, boş ekran, kutlama,
 * varlık türü) yerini alıyor. Emoji her telefonda başka çiziliyor ve ekranı
 * mesajlaşma uygulaması gibi gösteriyordu; arma her yerde aynı ve markaya ait.
 * İçerik dosyalarındaki emojiler duruyor (paylaşım metninde kullanılıyorlar),
 * sadece ekranda çizilmiyorlar.
 */
export function Crest({
  size = 44,
  icon,
  emoji,
  text,
  onInk = false,
  tone = 'gold',
  iconColor,
  style,
}: CrestProps) {
  const ring =
    tone === 'red' ? colors.redVivid : tone === 'muted' ? colors.borderStrong : colors.goldVivid;
  const ink = onInk
    ? colors.goldOnInk
    : tone === 'red'
      ? colors.red
      : tone === 'muted'
        ? colors.textMuted
        : colors.gold;
  const glyph = icon ?? (emoji ? emojiIcon(emoji) : undefined);
  const double = size >= 56;

  return (
    <View
      style={[
        styles.outer,
        { width: size, height: size, borderColor: ring },
        style,
      ]}
    >
      {double ? <View style={[styles.inner, { borderColor: ring }]} /> : null}
      {text ? (
        <Text
          style={[
            styles.text,
            { color: ink, fontSize: Math.round(size * 0.38), lineHeight: Math.round(size * 0.5) },
          ]}
        >
          {text}
        </Text>
      ) : glyph ? (
        <Ionicons name={glyph} size={Math.round(size * 0.44)} color={iconColor ?? ink} />
      ) : null}
    </View>
  );
}

/**
 * Altın ve gümüş dolu bir sikke olarak çizilir ve kendi metal rengini taşır;
 * diğer bütün kategoriler ortak altın çizgi ikonu kullanır.
 */
export const METAL_GLYPH_COLOR: Record<string, string | undefined> = {
  gold: colors.goldVivid,
  silver: '#A9A69E',
};

/** Marka arması: halka içinde "K". */
export function BrandMark({ size = 52, onInk = false }: { size?: number; onInk?: boolean }) {
  return <Crest size={size} text="K" onInk={onInk} />;
}

const EMOJI_ICON: Record<string, IconName> = {
  '🤑': 'cash-outline',
  '😎': 'glasses-outline',
  '🧱': 'layers-outline',
  '🙂': 'happy-outline',
  '😌': 'happy-outline',
  '💎': 'diamond-outline',
  '🔷': 'diamond-outline',
  '💠': 'prism-outline',
  '👑': 'medal-outline',
  '🏆': 'trophy-outline',
  '🪹': 'file-tray-outline',
  '🕳️': 'ellipse-outline',
  '🕸️': 'funnel-outline',
  '🔍': 'search-outline',
  '🧾': 'receipt-outline',
  '🪙': 'disc-outline',
  '🟨': 'square-outline',
  '⬜': 'square-outline',
  '🧊': 'cube-outline',
  '📦': 'cube-outline',
  '🤲': 'sparkles-outline',
  '🎉': 'sparkles-outline',
  '🎊': 'sparkles-outline',
  '✨': 'sparkles-outline',
  '👏': 'thumbs-up-outline',
  '🔥': 'flame-outline',
  '🚀': 'rocket-outline',
  '💰': 'wallet-outline',
  '💸': 'pricetags-outline',
  '🤫': 'eye-off-outline',
  '🤔': 'help-circle-outline',
  '🔒': 'lock-closed-outline',
  '🛋️': 'bed-outline',
  '🚲': 'bicycle-outline',
  '🚗': 'car-outline',
  '🏠': 'home-outline',
  '🏪': 'storefront-outline',
  '📷': 'camera-outline',
  '📱': 'phone-portrait-outline',
  '⌚': 'watch-outline',
  '💍': 'radio-button-off-outline',
  '📿': 'infinite-outline',
  '🎯': 'locate-outline',
  '🌾': 'leaf-outline',
  '🌱': 'leaf-outline',
  '✍️': 'create-outline',
  '😵‍💫': 'alert-circle-outline',
};

/** Tanımadığı emojide de boş kalmaz. */
export function emojiIcon(emoji: string): IconName {
  return EMOJI_ICON[emoji] ?? EMOJI_ICON[emoji.replace(/️/g, '')] ?? 'ellipse-outline';
}

const styles = StyleSheet.create({
  outer: {
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    position: 'absolute',
    top: 3,
    left: 3,
    right: 3,
    bottom: 3,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    opacity: 0.7,
  },
  text: { fontFamily: fonts.display, letterSpacing: 0.4, textAlign: 'center' },
});
