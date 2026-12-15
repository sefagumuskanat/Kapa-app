import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/theme';

interface SectionTitleProps {
  children: string;
  /** Başlığın yanındaki ikon. Verilmezse başlık yalnız durur. */
  icon?: keyof typeof Ionicons.glyphMap;
  /** İkon kutusunun rengi — varsayılan mor. */
  tone?: 'purple' | 'green' | 'gold' | 'red' | 'cyan';
}

const TONE = {
  purple: { fg: colors.purple, bg: colors.purpleSoft },
  green: { fg: colors.green, bg: colors.greenSoft },
  gold: { fg: colors.gold, bg: colors.goldSoft },
  red: { fg: colors.red, bg: colors.redSoft },
  cyan: { fg: colors.cyan, bg: colors.cyanSoft },
} as const;

/**
 * Kart ve bölüm başlığı.
 *
 * Başlıkların önünde emoji vardı ("🍰 Paran nerede duruyor?"). Emoji
 * platforma göre farklı çiziliyor, boyu yazıyla hizalanmıyor ve ekran
 * okuyucuda "pasta dilimi" diye okunuyordu. Yerine yazıyla aynı boyda,
 * aynı renk ailesinden, yumuşak bir kutu içinde duran ikon geldi.
 */
export function SectionTitle({ children, icon, tone = 'purple' }: SectionTitleProps) {
  const palette = TONE[tone];
  return (
    <View style={styles.row}>
      {icon ? (
        <View style={[styles.iconBox, { backgroundColor: palette.bg }]}>
          <Ionicons name={icon} size={16} color={palette.fg} />
        </View>
      ) : null}
      <Text style={[typography.subheading, styles.title]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconBox: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1, color: colors.text },
});
