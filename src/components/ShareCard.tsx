import React, { forwardRef } from 'react';
import { Platform, Share, StyleSheet, Text, View } from 'react-native';

import { liralikAdamim, ShareLine } from '@/content/share';
import { BRAND, KapaTier } from '@/content/vibes';
import { colors, fonts, radius, spacing, typography } from '@/theme';
import { formatCurrency } from '@/utils/format';

export { buildShareLines, buildShareMessage, liralikAdamim, liralikAdamsin } from '@/content/share';
export type { ShareLine, ShareMode } from '@/content/share';

interface ShareCardProps {
  tier: KapaTier;
  normalValue: number;
  /** Boşsa kartta yalnızca toplam görünür; doluysa mal varlığı da yazılır. */
  lines?: ShareLine[];
}

/** Instagram / WhatsApp story'nin oranı: 9:16. Dışa 1080×1920 olarak aktarılır. */
export const STORY_ASPECT = 9 / 16;
export const STORY_EXPORT = { width: 1080, height: 1920 } as const;

/**
 * Story olarak paylaşılmak üzere tasarlanmış kart.
 *
 * Ekran görüntüsü bundan alınır; bu yüzden kendi zeminini ve markasını
 * taşır ve oranı sabittir. Eskiden içerik kadar yer kaplayan yatay bir
 * karttı; story'ye konunca üstü altı boş kalıyor, Instagram da kenarlarını
 * kendi bulanık zeminiyle dolduruyordu.
 */
export const ShareCard = forwardRef<View, ShareCardProps>(
  ({ tier, normalValue, lines = [] }, ref) => {
    const detailed = lines.length > 0;
    return (
      <View ref={ref} collapsable={false} style={styles.card}>
        {/* Zemin süsü: iki yumuşak daire. Görsel düz beyaz bir dikdörtgen kalmasın diye. */}
        <View pointerEvents="none" style={[styles.blob, styles.blobTop]} />
        <View pointerEvents="none" style={[styles.blob, styles.blobBottom]} />

        <Text style={[typography.label, styles.brandTop]}>{BRAND.name}</Text>

        <View style={[styles.center, detailed && styles.centerDetailed]}>
          <Text style={detailed ? styles.emojiSmall : styles.emoji}>{tier.emoji}</Text>
          <Text
            style={[styles.amount, detailed && styles.amountDetailed]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatCurrency(normalValue)}
          </Text>
          <Text style={[typography.heading, styles.punchline]} numberOfLines={2} adjustsFontSizeToFit>
            {liralikAdamim(normalValue)}
          </Text>
          <View style={styles.tierPill}>
            <Text style={[typography.bodyStrong, styles.tierText]}>{tier.title}</Text>
          </View>
        </View>

        {detailed ? (
          <View style={styles.lines}>
            {lines.map((line) => (
              <View key={line.label} style={styles.line}>
                <Text style={[typography.bodyStrong, styles.lineLabel]} numberOfLines={1}>
                  {line.label}
                </Text>
                <Text style={[typography.bodyStrong, styles.lineValue]} numberOfLines={1}>
                  {formatCurrency(line.value, 'TRY', true)}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.footer}>
          <Text style={[typography.subheading, styles.question]}>{BRAND.tagline}</Text>
          <Text style={[typography.caption, styles.brand]}>{BRAND.name} ile ölç</Text>
        </View>
      </View>
    );
  },
);

ShareCard.displayName = 'ShareCard';

/** Yerleşik paylaşım sayfası — her platformda çalışır. */
export async function shareText(message: string): Promise<boolean> {
  try {
    const result = await Share.share(
      Platform.OS === 'ios' ? { message } : { message, title: BRAND.name },
    );
    return result.action !== Share.dismissedAction;
  } catch {
    return false;
  }
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 320,
    alignSelf: 'center',
    aspectRatio: STORY_ASPECT,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.gold,
  },
  blob: { position: 'absolute', borderRadius: radius.pill },
  blobTop: {
    width: 260,
    height: 260,
    top: -110,
    right: -90,
    backgroundColor: colors.goldSoft,
  },
  blobBottom: {
    width: 300,
    height: 300,
    bottom: -150,
    left: -120,
    backgroundColor: colors.greenSoft,
  },
  brandTop: { color: colors.gold, letterSpacing: 3 },

  center: { alignItems: 'center', gap: spacing.sm, alignSelf: 'stretch' },
  centerDetailed: { gap: spacing.xs },
  emoji: { fontSize: 64, lineHeight: 76 },
  emojiSmall: { fontSize: 40, lineHeight: 48 },
  amount: {
    fontFamily: fonts.displayBold,
    fontSize: 40,
    lineHeight: 48,
    letterSpacing: -0.5,
    color: colors.green,
    textAlign: 'center',
  },
  amountDetailed: { fontSize: 32, lineHeight: 40 },
  punchline: { color: colors.text, textAlign: 'center' },
  tierPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.goldSoft,
  },
  tierText: { color: colors.gold },

  lines: { alignSelf: 'stretch', gap: 6 },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  lineLabel: { color: colors.text, flex: 1 },
  lineValue: { color: colors.green },

  footer: { alignItems: 'center', gap: 2 },
  question: { color: colors.text, textAlign: 'center' },
  brand: { color: colors.textMuted },
});
