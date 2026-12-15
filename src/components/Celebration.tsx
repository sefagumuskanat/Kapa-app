import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Dimensions, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from './Button';
import { Crest } from './Crest';
import { Celebration as CelebrationContent } from '@/content/vibes';
import { colors, elevation, radius, spacing, typography } from '@/theme';
import type { AssetCategory } from '@/types';
import { formatCurrency } from '@/utils/format';

interface CelebrationOverlayProps {
  visible: boolean;
  content: CelebrationContent | null;
  /** Eklenen varlığın adı ve Normal Satış değeri. */
  assetName?: string;
  addedValue?: number | null;
  /** Ne eklendi? Yağan şey buna göre seçilir (altında altın para gibi). */
  category?: AssetCategory;
  /** Portföyün yeni toplamı. */
  newTotal?: number | null;
  onDismiss: () => void;
}

/**
 * Varlık eklendiğinde çıkan kutlama ekranı.
 * Uygulamanın "eğlence" vaadi en çok burada hissedilir.
 */
export function CelebrationOverlay({
  visible,
  content,
  assetName,
  addedValue,
  category,
  newTotal,
  onDismiss,
}: CelebrationOverlayProps) {
  const pop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) {
      pop.setValue(0);
      return;
    }
    Animated.spring(pop, {
      toValue: 1,
      friction: 5,
      tension: 90,
      useNativeDriver: true,
    }).start();
  }, [visible, pop]);

  if (!content) return null;

  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <Pressable style={styles.backdrop} onPress={onDismiss} accessibilityLabel="Kapat">
        <Shower active={visible} category={category} />

        <Animated.View style={[styles.card, { opacity: pop, transform: [{ scale }] }]}>
          <Crest size={72} emoji={content.emoji} style={styles.crest} />

          <Text style={[typography.shout, styles.headline]}>{content.headline}</Text>
          <Text style={[typography.body, styles.line]}>{content.line}</Text>

          {assetName ? (
            <View style={styles.assetPill}>
              <Text style={[typography.bodyStrong, styles.assetName]} numberOfLines={1}>
                {assetName}
              </Text>
              {addedValue != null && addedValue > 0 ? (
                <Text style={[typography.bodyStrong, styles.assetValue]}>
                  +{formatCurrency(addedValue, 'TRY', true)}
                </Text>
              ) : null}
            </View>
          ) : null}

          {newTotal != null ? (
            <View style={styles.totalBox}>
              <Text style={[typography.caption, styles.totalLabel]}>YENİ TOPLAMIN</Text>
              <Text
                style={[typography.title, styles.totalValue]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}
              >
                {formatCurrency(newTotal)}
              </Text>
            </View>
          ) : null}

          <Button label="Eyvallah" onPress={onDismiss} size="lg" fullWidth />
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

type IconName = keyof typeof Ionicons.glyphMap;

/**
 * Ne eklendiyse o yağar: altında altın para, dövizde banknot, evde anahtar…
 * Tanımadığımız kategoride klasik konfeti düşer.
 */
type ShowerSpec =
  | { kind: 'coin'; metal: Metal; glyph?: IconName }
  | { kind: 'note' }
  | { kind: 'icon'; icon: IconName }
  | { kind: 'confetti' };

interface Metal {
  fill: string;
  rim: string;
  inner: string;
}

/**
 * Yağan paraların metal renkleri. Tema paletinden bilerek daha parlak:
 * koyu perdenin önünde gerçekten "altın" görünmeleri gerekiyor ve üstlerinde
 * yazı yok.
 */
const GOLD: Metal = { fill: '#E2BC62', rim: '#F6DE9A', inner: '#B58E36' };
const SILVER: Metal = { fill: '#CFCDC7', rim: '#F2F0EB', inner: '#9E9B93' };
const NOTE = { fill: '#4E8F74', rim: '#9AD0B7' } as const;

const SHOWER: Record<AssetCategory, ShowerSpec> = {
  gold: { kind: 'coin', metal: GOLD },
  silver: { kind: 'coin', metal: SILVER },
  crypto: { kind: 'coin', metal: GOLD, glyph: 'logo-bitcoin' },
  currency: { kind: 'note' },
  jewelry: { kind: 'icon', icon: 'diamond' },
  watch: { kind: 'icon', icon: 'watch' },
  electronics: { kind: 'icon', icon: 'phone-portrait' },
  photography: { kind: 'icon', icon: 'camera' },
  vehicle: { kind: 'icon', icon: 'car-sport' },
  bicycle: { kind: 'icon', icon: 'bicycle' },
  furniture: { kind: 'icon', icon: 'bed' },
  collectible: { kind: 'icon', icon: 'trophy' },
  property: { kind: 'icon', icon: 'key' },
  other: { kind: 'confetti' },
};

/** Para yağmuru kalabalık olmalı; ikonlar daha seyrek düşer, arası konfetiyle dolar. */
const PIECE_COUNT: Record<ShowerSpec['kind'], number> = {
  coin: 38,
  note: 26,
  icon: 30,
  confetti: 26,
};

/** Konfeti de aynı kumaştan: altın, fildişi, bir tutam zümrüt. */
const CONFETTI_COLORS = [colors.goldVivid, colors.goldOnInk, colors.onInk, colors.greenVivid] as const;
const ICON_COLORS = [colors.goldOnInk, colors.onInk, GOLD.fill] as const;

interface Piece {
  key: string;
  shape: 'coin' | 'note' | 'icon' | 'confetti';
  left: number;
  size: number;
  color: string;
  delay: number;
  duration: number;
  drift: number;
  spin: number;
}

function buildPieces(spec: ShowerSpec): Piece[] {
  const count = PIECE_COUNT[spec.kind];
  return Array.from({ length: count }).map((_, index) => {
    // İkon yağmurunda her üç parçadan biri küçük konfeti: boşluk kalmasın.
    const shape: Piece['shape'] = spec.kind === 'icon' && index % 3 === 2 ? 'confetti' : spec.kind;
    const size =
      shape === 'coin'
        ? 16 + Math.random() * 18
        : shape === 'note'
          ? 30 + Math.random() * 12
          : shape === 'icon'
            ? 18 + Math.random() * 14
            : 6 + Math.random() * 8;
    return {
      key: `piece-${index}`,
      shape,
      left: Math.random() * (SCREEN_WIDTH - size),
      size,
      color:
        shape === 'icon'
          ? ICON_COLORS[index % ICON_COLORS.length]
          : CONFETTI_COLORS[index % CONFETTI_COLORS.length],
      // Para tek seferde değil, bir süre yağar.
      delay: Math.random() * (shape === 'confetti' ? 400 : 1100),
      duration: (shape === 'coin' ? 1500 : 1900) + Math.random() * 1300,
      drift: (Math.random() - 0.5) * (shape === 'coin' ? 40 : 90),
      spin: Math.random() > 0.5 ? 1 : -1,
    };
  });
}

/** Kutlama yağmuru — ek bağımlılık olmadan, sadece Animated ile. */
function Shower({ active, category }: { active: boolean; category?: AssetCategory }) {
  const spec = SHOWER[category ?? 'other'] ?? SHOWER.other;
  const pieces = useMemo(() => buildPieces(spec), [spec]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {pieces.map((piece) => (
        <ShowerPiece key={piece.key} active={active} piece={piece} spec={spec} />
      ))}
    </View>
  );
}

function ShowerPiece({ active, piece, spec }: { active: boolean; piece: Piece; spec: ShowerSpec }) {
  const { shape, left, size, color, delay, duration, drift, spin } = piece;
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) {
      progress.setValue(0);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration,
      delay,
      // Para ağırdır: hızlanarak düşer. Kâğıt ve konfeti süzülür.
      easing: shape === 'coin' ? Easing.in(Easing.quad) : Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [active, progress, duration, delay, shape]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-60, SCREEN_HEIGHT + 40],
  });
  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [0, drift] });
  const opacity = progress.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] });

  if (shape === 'coin' && spec.kind === 'coin') {
    // Havada dönen para: yüzü dönerken incelip tekrar açılır.
    const flip = progress.interpolate({
      inputRange: [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1],
      outputRange: [1, 0.15, 1, 0.15, 1, 0.15, 1, 0.15, 1],
    });
    const tilt = progress.interpolate({
      inputRange: [0, 1],
      outputRange: ['0deg', `${spin * 70}deg`],
    });
    const { metal, glyph } = spec;
    return (
      <Animated.View
        style={[
          styles.piece,
          { left, opacity, transform: [{ translateY }, { translateX }, { rotate: tilt }, { scaleX: flip }] },
        ]}
      >
        <View
          style={[
            styles.coin,
            {
              width: size,
              height: size,
              backgroundColor: metal.fill,
              borderColor: metal.rim,
              borderWidth: Math.max(1.5, size * 0.07),
            },
          ]}
        >
          {glyph ? (
            <Ionicons name={glyph} size={size * 0.56} color={metal.inner} />
          ) : (
            <View
              style={[
                styles.coinInner,
                { width: size * 0.56, height: size * 0.56, borderColor: metal.inner },
              ]}
            />
          )}
        </View>
      </Animated.View>
    );
  }

  const rotate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', `${spin * (shape === 'confetti' ? 540 : shape === 'note' ? 300 : 140)}deg`],
  });
  const transform = [{ translateY }, { translateX }, { rotate }];

  if (shape === 'note') {
    return (
      <Animated.View style={[styles.piece, { left, opacity, transform }]}>
        <View style={[styles.note, { width: size, height: size * 0.54 }]}>
          <View style={[styles.noteSeal, { width: size * 0.26, height: size * 0.26 }]} />
        </View>
      </Animated.View>
    );
  }

  if (shape === 'icon' && spec.kind === 'icon') {
    return (
      <Animated.View style={[styles.piece, { left, opacity, transform }]}>
        <Ionicons name={spec.icon} size={size} color={color} />
      </Animated.View>
    );
  }

  return (
    <Animated.View
      style={[
        styles.piece,
        { left, width: size, height: size * 1.6, borderRadius: 2, backgroundColor: color, opacity, transform },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', top: 0 },
  coin: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  coinInner: { borderRadius: radius.pill, borderWidth: 1 },
  note: {
    borderRadius: 3,
    borderWidth: 1,
    borderColor: NOTE.rim,
    backgroundColor: NOTE.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteSeal: { borderRadius: radius.pill, borderWidth: 1, borderColor: NOTE.rim },
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.goldVivid,
    ...elevation.lg,
  },
  crest: { marginBottom: spacing.sm },
  headline: { color: colors.text, textAlign: 'center' },
  line: { color: colors.textMuted, textAlign: 'center', marginBottom: spacing.sm },
  assetPill: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSunken,
  },
  assetName: { flex: 1, color: colors.text },
  assetValue: { color: colors.green },
  totalBox: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.md,
  },
  totalLabel: { color: colors.gold, letterSpacing: 1.5, fontSize: 10.5 },
  totalValue: { color: colors.text },
});
