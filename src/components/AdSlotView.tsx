import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { adsAvailable, BannerAd, BannerAdSize } from '@/ads/mobileAds';
import { AD_UNITS, NON_PERSONALIZED_ONLY } from '@/config/ads';
import { adService, AdCreative, AdSlot } from '@/services';
import { useApp } from '@/store/AppContext';
import { colors, fonts, radius, spacing, typography } from '@/theme';

interface AdSlotViewProps {
  slot: AdSlot;
  onPressCta: () => void;
}

/**
 * Reklam alanı. Reklam isteği hiçbir finansal veri taşımaz;
 * gönderilen payload kullanıcıya açıkça gösterilir.
 */
export function AdSlotView({ slot, onPressCta }: AdSlotViewProps) {
  const { isPremium } = useApp();
  const [creative, setCreative] = useState<AdCreative | null>(null);
  /**
   * Gerçek banner yüklenemezse (ağ yok, envanter yok, SDK yok) alan boş
   * kalmasın diye yer tutucu metin devrede kalıyor. "Reklam yüklenemedi"
   * yazmıyoruz; kullanıcının umurunda değil.
   */
  const [bannerLoaded, setBannerLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void adService
      .requestAd({ slot, locale: 'tr-TR' }, isPremium)
      .then((result) => {
        if (active) setCreative(result);
      });
    return () => {
      active = false;
    };
  }, [slot, isPremium]);

  if (!creative) return null;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={[typography.label, styles.tag]}>REKLAM</Text>
        <View style={styles.privacyTag}>
          <Ionicons name="shield-checkmark-outline" size={11} color={colors.textMuted} />
          <Text style={[typography.caption, styles.privacyText]}>Hedefleme yok</Text>
        </View>
      </View>
      {adsAvailable && BannerAd ? (
        <View style={styles.bannerWrap}>
          <BannerAd
            unitId={AD_UNITS.banner}
            size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
            requestOptions={{ requestNonPersonalizedAdsOnly: NON_PERSONALIZED_ONLY }}
            onAdLoaded={() => setBannerLoaded(true)}
            onAdFailedToLoad={() => setBannerLoaded(false)}
          />
        </View>
      ) : null}

      {!bannerLoaded ? (
        <>
          <Text style={[typography.bodyStrong, styles.headline]}>{creative.headline}</Text>
          <Text style={[typography.caption, styles.body]}>{creative.body}</Text>
        </>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={onPressCta}
        style={({ pressed }) => [styles.cta, pressed && styles.pressed]}
      >
        <Text style={[typography.caption, styles.ctaText]}>{creative.ctaLabel}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    borderStyle: 'dashed',
    backgroundColor: 'transparent',
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  tag: { color: colors.textFaint },
  privacyTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginLeft: 'auto',
  },
  privacyText: { color: colors.textMuted },
  bannerWrap: { alignItems: 'center' },
  headline: { color: colors.text },
  body: { color: colors.textMuted },
  cta: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  ctaText: { color: colors.gold, fontFamily: fonts.bodyBold },
  pressed: { opacity: 0.7 },
});
