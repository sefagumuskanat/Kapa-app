import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SCENARIO_VIBE } from '@/content/vibes';
import { colors, elevation, radius, scenarioColors, spacing, typography } from '@/theme';
import { Currency, ValuationScenario } from '@/types';
import { formatCurrency, SCENARIO_HINT, SCENARIO_LABEL } from '@/utils/format';

interface ValueCardProps {
  scenario: ValuationScenario;
  value: number;
  currency?: Currency;
  /** Normal Satış ana metriktir; vurgulu gösterilir. */
  emphasized?: boolean;
  compact?: boolean;
  onPress?: () => void;
  selected?: boolean;
  /** Tek fiyatlı kalemde senaryo adı yerine geçen başlık ve açıklama. */
  label?: string;
  hint?: string;
}

/**
 * Üç senaryodan birini gösteren kart.
 * Ürün kuralı: yalnızca fast / normal / patient gösterilir, dördüncü değer yoktur.
 */
export function ValueCard({
  scenario,
  value,
  currency = 'TRY',
  emphasized = false,
  compact = false,
  onPress,
  selected = false,
  label = compact ? SCENARIO_SHORT[scenario] : SCENARIO_LABEL[scenario],
  hint = SCENARIO_HINT[scenario],
}: ValueCardProps) {
  const accent = scenarioColors[scenario];
  const Container = onPress ? Pressable : View;

  return (
    <Container
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${label}: ${formatCurrency(value, currency)}`}
      accessibilityState={onPress ? { selected } : undefined}
      onPress={onPress}
      style={[
        styles.card,
        compact && styles.compact,
        // Ana metrik (normal satış) çerçeveyle değil, üstündeki ince altın
        // çizgiyle işaretlenir; renkli kalın kenarlık şablon gibi duruyordu.
        emphasized && styles.emphasized,
        selected && { borderColor: accent },
      ]}
    >
      {emphasized ? <View style={styles.topRule} /> : null}
      <View style={styles.labelRow}>
        {compact ? null : (
          <Ionicons name={SCENARIO_VIBE[scenario].icon} size={14} color={colors.textFaint} />
        )}
        <Text
          style={[typography.label, styles.label, compact && styles.labelCompact]}
          numberOfLines={1}
        >
          {label.toLocaleUpperCase('tr-TR')}
        </Text>
      </View>

      <Text
        style={[compact ? typography.subheading : typography.heading, { color: accent }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
      >
        {formatCurrency(value, currency, compact)}
      </Text>

      {!compact ? (
        <Text style={[typography.caption, styles.hint]} numberOfLines={2}>
          {hint}
        </Text>
      ) : null}
    </Container>
  );
}

/** Üç senaryoyu yan yana gösteren hazır satır. */
export function ValueCardRow({
  fast,
  normal,
  patient,
  currency = 'TRY',
  compact = true,
}: {
  fast: number;
  normal: number;
  patient: number;
  currency?: Currency;
  compact?: boolean;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowItem}>
        <ValueCard scenario="fast" value={fast} currency={currency} compact={compact} />
      </View>
      <View style={styles.rowItem}>
        <ValueCard scenario="normal" value={normal} currency={currency} compact={compact} emphasized />
      </View>
      <View style={styles.rowItem}>
        <ValueCard scenario="patient" value={patient} currency={currency} compact={compact} />
      </View>
    </View>
  );
}

/** Üçlü satırda tam etiket sığmıyor; anlam korunarak kısaltılıyor. */
const SCENARIO_SHORT: Record<ValuationScenario, string> = {
  fast: 'Hızlı',
  normal: 'Normal',
  patient: 'Tok satıcı',
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    minHeight: 96,
    justifyContent: 'center',
    ...elevation.sm,
  },
  emphasized: {
    borderColor: colors.borderStrong,
    ...elevation.md,
  },
  topRule: {
    position: 'absolute',
    top: 0,
    left: spacing.md,
    right: spacing.md,
    height: 2,
    backgroundColor: colors.goldVivid,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  compact: { padding: spacing.sm + 4, minHeight: 88, gap: spacing.xs },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  label: { color: colors.textMuted, flexShrink: 1 },
  labelCompact: { fontSize: 9.5, letterSpacing: 0.9 },
  hint: { color: colors.textFaint },
  row: { flexDirection: 'row', gap: spacing.sm },
  rowItem: { flex: 1 },
});
