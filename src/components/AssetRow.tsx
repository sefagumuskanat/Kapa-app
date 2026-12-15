import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, elevation, radius, spacing, TOUCH_TARGET, typography } from '@/theme';
import { getAssetType } from '@/catalog';
import { Asset, ValuationSnapshot } from '@/types';
import { CATEGORY_ICON, CATEGORY_TONE } from '@/content/vibes';
import {
  CATEGORY_LABEL,
  CONDITION_LABEL,
  formatCurrency,
  formatSignedCurrency,
  formatQuantity,
  unitLabel,
} from '@/utils/format';

interface AssetRowProps {
  asset: Asset;
  valuation: ValuationSnapshot | null;
  onPress: () => void;
}

/** Liste satırı: ad + Normal Satış değeri + kâr/zarar. */
export function AssetRow({ asset, valuation, onPress }: AssetRowProps) {
  const gain = valuation?.unrealizedGain ?? null;
  /** Değer hesaplanamadıysa rakam yerine kullanıcıyı yönlendir. */
  const needsValue = valuation != null && valuation.normalValue <= 0;
  const gainTone = gain == null ? colors.textFaint : gain >= 0 ? colors.green : colors.red;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${asset.name}, ${
        valuation ? formatCurrency(valuation.normalValue) : 'değer hesaplanıyor'
      }`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.iconBox, { backgroundColor: TONE[CATEGORY_TONE[asset.category]].bg }]}>
        <Ionicons
          name={CATEGORY_ICON[asset.category]}
          size={20}
          color={TONE[CATEGORY_TONE[asset.category]].fg}
        />
      </View>

      <View style={styles.body}>
        <Text style={[typography.bodyStrong, styles.name]} numberOfLines={1}>
          {asset.name}
        </Text>
        <Text style={[typography.caption, styles.meta]} numberOfLines={1}>
          {CATEGORY_LABEL[asset.category]} · {describeQuantity(asset)} · {CONDITION_LABEL[asset.condition]}
        </Text>
      </View>

      <View style={styles.values}>
        {/* Değeri hiç hesaplanamayan kalemde "0 ₺" yazmak yanlış izlenim verir. */}
        <Text
          style={[typography.bodyStrong, needsValue ? styles.needsValue : styles.value]}
          numberOfLines={1}
        >
          {needsValue
            ? 'değer gir'
            : valuation
              ? formatCurrency(valuation.normalValue, valuation.currency, true)
              : '—'}
        </Text>
        <Text style={[typography.caption, { color: gainTone }]} numberOfLines={1}>
          {needsValue ? 'dokun, gir' : gain == null ? 'kaça aldın?' : formatSignedCurrency(gain)}
        </Text>
      </View>

      <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
    </Pressable>
  );
}

function describeQuantity(asset: Asset): string {
  const symbol = getAssetType(asset.typeId)?.quote?.symbol;
  return `${formatQuantity(asset.quantity)} ${unitLabel(asset.unit, symbol)}`;
}

const TONE = {
  gold: { fg: colors.gold, bg: colors.goldSoft },
  green: { fg: colors.green, bg: colors.greenSoft },
  cyan: { fg: colors.cyan, bg: colors.cyanSoft },
  purple: { fg: colors.purple, bg: colors.purpleSoft },
  neutral: { fg: colors.textMuted, bg: colors.skeleton },
} as const;

const styles = StyleSheet.create({
  row: {
    minHeight: TOUCH_TARGET + 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...elevation.sm,
  },
  pressed: { opacity: 0.7 },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    // Beyaz satırın içinde oyuk gibi duran kutu.
    backgroundColor: colors.surfaceSunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 22, lineHeight: 28 },
  body: { flex: 1, gap: 2 },
  name: { color: colors.text },
  meta: { color: colors.textMuted },
  values: { alignItems: 'flex-end', gap: 2 },
  value: { color: colors.text },
  needsValue: { color: colors.gold },
});
