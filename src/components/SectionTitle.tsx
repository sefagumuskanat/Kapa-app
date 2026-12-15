import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/theme';

interface SectionTitleProps {
  children: string;
  /** Başlığın yanındaki ikon. Verilmezse başlık yalnız durur. */
  icon?: keyof typeof Ionicons.glyphMap;
  /**
   * Eskiden ikon kutusunun rengini seçiyordu. Yeni dilde bütün başlıklar aynı
   * altın ikonla duruyor; yalnızca `red` (uyarı bölümü) kendi rengini korur.
   */
  tone?: 'purple' | 'green' | 'gold' | 'red' | 'cyan';
}

/**
 * Kart ve bölüm başlığı.
 *
 * Her başlığın önünde ayrı renkte bir kutu vardı (mor, yeşil, sarı, mavi);
 * ekran bir şablon gibi duruyordu. Artık ikon kutusuz, ince ve tek renk:
 * başlığı serif yazı taşıyor, ikon sadece eşlik ediyor.
 */
export function SectionTitle({ children, icon, tone = 'gold' }: SectionTitleProps) {
  const iconColor = tone === 'red' ? colors.red : colors.gold;
  return (
    <View style={styles.row}>
      {icon ? <Ionicons name={outlined(icon)} size={17} color={iconColor} /> : null}
      <Text style={[typography.subheading, styles.title]}>{children}</Text>
    </View>
  );
}

/** Dolu ikon ağır duruyor; varsa aynı ikonun çizgi hâlini kullan. */
function outlined(name: keyof typeof Ionicons.glyphMap): keyof typeof Ionicons.glyphMap {
  if (name.endsWith('-outline') || name.endsWith('-sharp')) return name;
  const candidate = `${name}-outline`;
  return candidate in Ionicons.glyphMap ? (candidate as keyof typeof Ionicons.glyphMap) : name;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1, color: colors.text },
});
