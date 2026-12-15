import React, { forwardRef } from 'react';
import { Platform, Share, StyleSheet, Text, View } from 'react-native';

import { liralikAdamim, ShareLine } from '@/content/share';
import { Crest } from './Crest';
import { BRAND, KAPA_TIERS, KapaTier } from '@/content/vibes';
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
        {/* İç çerçeve: sertifika / davetiye kenarı gibi ince altın çizgi. */}
        <View pointerEvents="none" style={styles.frame} />

        <Text style={[typography.label, styles.brandTop]}>{BRAND.name}</Text>

        <View style={[styles.center, detailed && styles.centerDetailed]}>
          <Crest
            size={detailed ? 48 : 68}
            onInk
            text={ROMAN[KAPA_TIERS.indexOf(tier)]}
            emoji={tier.emoji}
          />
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
          <View style={styles.tierRow}>
            <View style={styles.tierRule} />
            <Text style={[typography.label, styles.tierText]}>
              {tier.title.toLocaleUpperCase('tr-TR')}
            </Text>
            <View style={styles.tierRule} />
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

/** Kademe arması: altı kademe, altı Roma rakamı. */
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 320,
    alignSelf: 'center',
    aspectRatio: STORY_ASPECT,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xl + spacing.sm,
    paddingHorizontal: spacing.lg + spacing.xs,
    borderRadius: radius.lg,
    backgroundColor: colors.ink,
  },
  frame: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    bottom: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.hairlineOnInk,
  },
  brandTop: { color: colors.goldOnInk, letterSpacing: 4, fontSize: 11 },

  center: { alignItems: 'center', gap: spacing.sm, alignSelf: 'stretch' },
  centerDetailed: { gap: spacing.xs },
  amount: {
    fontFamily: fonts.displayBold,
    fontSize: 38,
    lineHeight: 46,
    letterSpacing: -0.8,
    color: colors.onInk,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  amountDetailed: { fontSize: 30, lineHeight: 38, marginTop: spacing.xs },
  punchline: { color: colors.onInkMuted, textAlign: 'center' },
  tierRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  tierRule: { width: 18, height: StyleSheet.hairlineWidth, backgroundColor: colors.goldOnInk },
  tierText: { color: colors.goldOnInk, letterSpacing: 2.2 },

  lines: { alignSelf: 'stretch' },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairlineOnInk,
  },
  lineLabel: { color: colors.onInkMuted, flex: 1, fontFamily: fonts.body },
  lineValue: { color: colors.onInk },

  footer: { alignItems: 'center', gap: 2 },
  question: { color: colors.onInk, textAlign: 'center' },
  brand: { color: colors.goldOnInk, letterSpacing: 0.4 },
});
