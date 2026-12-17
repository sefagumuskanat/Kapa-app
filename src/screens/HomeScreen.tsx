import { Ionicons } from '@expo/vector-icons';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AdSlotView,
  AssetRow,
  Card,
  Disclaimer,
  DonutChart,
  EmptyState,
  ErrorState,
  PaywallTeaser,
  PortfolioSkeleton,
  RankBadge,
  SectionTitle,
  SourceStamp,
  ValueCardRow,
 AdOverlay, Button } from '@/components';
import { Screen } from '@/components/Screen';
import type { DonutSlice } from '@/components';
import { LAUNCH_INTERSTITIAL_ENABLED } from '@/config/ads';
import type { RootStackParamList, TabParamList } from '@/navigation/types';
import { describeValuationSources, rankService } from '@/services';
import { useApp } from '@/store/AppContext';
import { colors, fonts, radius, spacing, typography } from '@/theme';
import { RankResult } from '@/types';
import { ReminderBanner } from '@/components/ReminderBanner';
import { liralikAdamsin } from '@/content/share';
import { BRAND, EMPTY, KAPA_TIERS, resolveKapaTier } from '@/content/vibes';
import {
  CATEGORY_LABEL,
  formatCurrency,
  formatPercent,
  formatSignedCurrency,
} from '@/utils/format';

type Props = BottomTabScreenProps<TabParamList, 'Home'>;

/**
 * Açılış reklamı uygulama başına bir kez. Bileşen state'i yetmiyor: ana ekran
 * boş listede erken dönüyor, orada AdOverlay hiç mount edilmiyor. Bayrak
 * olmasaydı kullanıcı ilk varlığını eklediği anda — yani kutlama ekranının
 * üstünde — "açılış" reklamı patlıyordu. Bayrak ayrıca sekmeler arası gidip
 * gelirken reklamın tekrar açılmasını da engelliyor.
 */
let appOpenAdConsumed = false;

export function HomeScreen({ navigation }: Props) {
  const root = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {
    status,
    error,
    offline,
    revaluating,
    assets,
    valuations,
    portfolio,
    consent,
    isPremium,
    reload,
    revaluate,
    staleAssets,
    dismissReminder,
    migrationNotice,
    dismissMigrationNotice,
  } = useApp();

  const [rank, setRank] = useState<RankResult | null>(null);
  // Açılış reklamı AdMob kuralı gereği kapalı (bkz. LAUNCH_INTERSTITIAL_ENABLED).
  const [openAdVisible, setOpenAdVisible] = useState(
    LAUNCH_INTERSTITIAL_ENABLED && !appOpenAdConsumed,
  );
  // Paylaşımdan önce reklam.
  const [shareAdVisible, setShareAdVisible] = useState(false);

  useEffect(() => {
    appOpenAdConsumed = true;
  }, []);

  useEffect(() => {
    if (!consent.granted || !portfolio) {
      setRank(null);
      return;
    }
    let active = true;
    void rankService.getRank(portfolio.totals.normal).then((result) => {
      if (active) setRank(result);
    });
    return () => {
      active = false;
    };
  }, [consent.granted, portfolio]);

  const slices = useMemo<DonutSlice[]>(
    () =>
      (portfolio?.byCategory ?? []).map((entry) => ({
        key: entry.category,
        label: CATEGORY_LABEL[entry.category],
        value: entry.normalValue,
      })),
    [portfolio],
  );

  /** Kâr/zararı hesaplanabilen kategoriler; hiç bilinen alımı olmayan görünmez. */
  const gainRows = useMemo(
    () => (portfolio?.byCategory ?? []).filter((entry) => entry.gain?.gain != null),
    [portfolio],
  );

  const recent = useMemo(
    () =>
      [...assets]
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, 3),
    [assets],
  );

  if (status === 'error') {
    return (
      <Screen wordmark title={BRAND.name} subtitle={BRAND.tagline}>
        <ErrorState
          description={error ?? 'Bir şeyler yüklenemedi. Bir daha deneyelim mi?'}
          onRetry={() => void reload()}
        />
      </Screen>
    );
  }

  if (status === 'loading' || (revaluating && !portfolio)) {
    return (
      <Screen wordmark title={BRAND.name} subtitle={BRAND.tagline}>
        <PortfolioSkeleton />
      </Screen>
    );
  }

  if (status === 'empty' || assets.length === 0) {
    return (
      <Screen wordmark title={BRAND.name} subtitle={BRAND.tagline} offline={offline}>
        {/* Liste bozuk kayıt yüzünden boşsa bunu söylemeden "boş" demek olmaz. */}
        {migrationNotice?.unreadable ? (
          <Card style={styles.migrationCard}>
            <SectionTitle icon="alert-circle-outline" tone="cyan">Kayıtlı listen okunamadı</SectionTitle>
            <Text style={[typography.caption, styles.migrationText]}>
              Telefondaki kayıt bozuk çıktı, o yüzden liste boş açıldı. Bozuk kaydı silmedik;
              telefonda yedek olarak duruyor.
            </Text>
            <Button label="Tamam" onPress={dismissMigrationNotice} variant="secondary" fullWidth />
          </Card>
        ) : null}
        <EmptyState
          emoji={EMPTY.home.emoji}
          title={EMPTY.home.title}
          description={EMPTY.home.line}
          actionLabel="Hadi bir şeyler ekle"
          onAction={() => root.navigate('AddAsset')}
        />
      </Screen>
    );
  }

  const totals = portfolio?.totals ?? { fast: 0, normal: 0, patient: 0 };
  const tier = resolveKapaTier(totals.normal);
  const tierIndex = KAPA_TIERS.indexOf(tier);

  return (
    <Screen
      wordmark
      title={BRAND.name}
      subtitle={BRAND.tagline}
      offline={offline}
      onRefresh={() => void revaluate()}
      refreshing={revaluating}
      headerRight={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fiyatları yenile"
          onPress={() => void revaluate()}
          style={styles.headerAction}
        >
          <Ionicons name="refresh" size={20} color={colors.textMuted} />
        </Pressable>
      }
    >
      <AdOverlay
        slot="app-open"
        visible={openAdVisible}
        onFinished={() => setOpenAdVisible(false)}
        onUpgrade={() => {
          setOpenAdVisible(false);
          root.navigate('Paywall', { source: 'app-open-ad' });
        }}
      />

      <AdOverlay
        slot="before-share"
        visible={shareAdVisible}
        onFinished={() => {
          setShareAdVisible(false);
          root.navigate('Share');
        }}
        onUpgrade={() => {
          setShareAdVisible(false);
          root.navigate('Paywall', { source: 'share-ad' });
        }}
      />

      {/* Karne: "kaç paralık adamsın" sorusunun doğrudan cevabı. */}
      <Card elevated style={styles.totalCard}>
        <View style={styles.verdictRow}>
          {/* Emoji yerine sınıf arması: altı kademenin kaçıncısında olduğun. */}
          <View style={styles.crest} accessibilityLabel={`Kademe ${tierIndex + 1} / ${KAPA_TIERS.length}`}>
            <Text style={styles.crestNumeral}>{ROMAN[tierIndex] ?? ''}</Text>
          </View>
          <View style={styles.verdictText}>
            <Text style={[typography.heading, styles.verdictTitle]}>{tier.title}</Text>
            <Text style={[typography.caption, styles.verdictLine]}>{tier.line}</Text>
          </View>
        </View>

        <View style={styles.verdictDivider} />

        <Text style={[typography.label, styles.totalLabel]}>ELİNDEKİLERİN TOPLAMI</Text>
        <Text
          style={[typography.display, styles.totalValue]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
        >
          {formatCurrency(totals.normal)}
        </Text>

        {/* Asıl replik: rakamın hemen altında. */}
        <Text
          style={[typography.subheading, styles.punchline]}
          numberOfLines={2}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
        >
          {liralikAdamsin(totals.normal)}
        </Text>

        {portfolio?.unrealizedGain != null ? (
          <View style={styles.gainPill}>
            <Ionicons
              name={portfolio.unrealizedGain >= 0 ? 'arrow-up' : 'arrow-down'}
              size={12}
              color={portfolio.unrealizedGain >= 0 ? colors.greenOnInk : colors.redOnInk}
            />
            <Text
              style={[
                typography.caption,
                { color: portfolio.unrealizedGain >= 0 ? colors.greenOnInk : colors.redOnInk },
              ]}
            >
              {formatSignedCurrency(portfolio.unrealizedGain)}
            </Text>
          </View>
        ) : null}

        <Button
          label="Paylaş"
          icon="share-social-outline"
          onPress={() => setShareAdVisible(true)}
          variant="onInk"
          fullWidth
          style={styles.shareButton}
        />
        <Text style={[typography.caption, styles.shareHint]}>
          Düşman çatlatacaksan buradan paylaş
        </Text>
      </Card>

      {/* Eski sürümden veri taşındıysa kullanıcıya söyle — sessiz kalmak olmaz. */}
      {migrationNotice ? (
        <Card style={styles.migrationCard}>
          <SectionTitle icon="refresh-outline" tone="cyan">Kayıtların güncellendi</SectionTitle>
          <Text style={[typography.caption, styles.migrationText]}>
            {migrationNotice.migrated > 0
              ? `${migrationNotice.migrated} kalem yeni sürüme taşındı. Değerlerini bir kontrol et, gerekirse güncelle.`
              : ''}
            {migrationNotice.dropped > 0
              ? ` ${migrationNotice.dropped} kayıt okunamadı ve listeden çıkarıldı, kusura bakma.`
              : ''}
            {migrationNotice.unreadable
              ? ' Kayıtlı listen okunamadı, o yüzden liste boş açıldı. Bozuk kaydı silmedik; telefonda yedek olarak duruyor.'
              : ''}
          </Text>
          <Button label="Tamam" onPress={dismissMigrationNotice} variant="secondary" fullWidth />
        </Card>
      ) : null}

      {staleAssets.length > 0 ? (
        <ReminderBanner
          count={staleAssets.length}
          onPress={() => navigation.navigate('Assets')}
          onDismiss={() => void dismissReminder()}
        />
      ) : null}

      {/* Üç senaryo kartı. Elde yalnızca altın/döviz gibi fiyatı belli şeyler varsa üçü de
          yukarıdaki toplamla aynı çıkar; aynı rakamı üç kez yazmıyoruz. */}
      {totals.fast !== totals.normal || totals.patient !== totals.normal ? (
        <ValueCardRow fast={totals.fast} normal={totals.normal} patient={totals.patient} />
      ) : null}

      {/* Kategori dağılımı */}
      <Card style={styles.chartCard}>
        <SectionTitle icon="pie-chart-outline" tone="purple">Paran nerede duruyor?</SectionTitle>
        <DonutChart
          slices={slices}
          centerValue={formatCurrency(totals.normal, 'TRY', true)}
          centerLabel="toplam"
        />
      </Card>

      {/*
        Neyden ne kazandın. Kullanıcının sorusu "altından toplamda ne kâr
        ettim" — cevap kategori satırında. Satıra basınca o kategorinin
        kalemleri, kaleme basınca da alım alım kırılımı açılıyor.
      */}
      {gainRows.length > 0 ? (
        <Card style={styles.gainCard}>
          <SectionTitle icon="trending-up-outline" tone="green">Neyden ne kazandın?</SectionTitle>
          {gainRows.map((entry) => (
            <Pressable
              key={entry.category}
              accessibilityRole="button"
              accessibilityLabel={`${CATEGORY_LABEL[entry.category]} kalemlerini aç`}
              onPress={() => navigation.navigate('Assets', { category: entry.category })}
              style={({ pressed }) => [styles.gainRow, pressed && styles.pressed]}
            >
              <View style={styles.gainBody}>
                <Text style={[typography.bodyStrong, styles.gainTitle]}>
                  {CATEGORY_LABEL[entry.category]}
                </Text>
                <Text style={[typography.caption, styles.gainMuted]}>
                  {formatCurrency(entry.gain.cost, 'TRY', true)} verdin · bugün{' '}
                  {formatCurrency(entry.gain.value, 'TRY', true)}
                  {entry.gain.unknownLotCount > 0
                    ? ` · ${entry.gain.unknownLotCount} alım hesap dışı`
                    : ''}
                </Text>
              </View>
              <View style={styles.gainValue}>
                <Text
                  style={[
                    typography.bodyStrong,
                    { color: (entry.gain.gain as number) >= 0 ? colors.green : colors.red },
                  ]}
                >
                  {formatSignedCurrency(entry.gain.gain as number)}
                </Text>
                {entry.gain.gainRatio != null ? (
                  <Text style={[typography.caption, styles.gainMuted]}>
                    {entry.gain.gainRatio >= 0 ? '+' : '-'}
                    {formatPercent(Math.abs(entry.gain.gainRatio), 1)}
                  </Text>
                ) : null}
              </View>
              <Ionicons name="chevron-forward" size={14} color={colors.textFaint} />
            </Pressable>
          ))}
          <Text style={[typography.caption, styles.gainMuted]}>
            Sadece kaça aldığını bildiğimiz alımlar sayılıyor. Hangi gün aldığın ne kazandırdı,
            kalemin içinde alım alım yazıyor.
          </Text>
        </Card>
      ) : null}

      {/* Sıralama özeti */}
      <Pressable
        accessibilityRole="button"
        onPress={() => navigation.navigate('Ranking')}
        style={({ pressed }) => [styles.rankRow, pressed && styles.pressed]}
      >
        <RankBadge rank={rank} consentGranted={consent.granted} />
        <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
      </Pressable>

      {!isPremium ? (
        <PaywallTeaser
          title="Premium’a bir bakıver"
          description="Altın, döviz, kripto fiyatları kendiliğinden güncellensin; reklam da çıkmasın."
          onPress={() => root.navigate('Paywall', { source: 'home' })}
        />
      ) : null}

      {/* Son varlıklar */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <SectionTitle icon="time-outline" tone="purple">Son eklediklerin</SectionTitle>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Assets')}>
            <Text style={[typography.caption, styles.link]}>Hepsi</Text>
          </Pressable>
        </View>
        <View style={styles.list}>
          {recent.map((asset) => (
            <AssetRow
              key={asset.id}
              asset={asset}
              valuation={valuations[asset.id] ?? null}
              onPress={() => root.navigate('AssetDetail', { assetId: asset.id })}
            />
          ))}
        </View>
      </View>

      {portfolio ? (
        <SourceStamp label={describeValuationSources(Object.values(valuations))} timestamp={portfolio.createdAt} />
      ) : null}

      <AdSlotView slot="home-footer" onPressCta={() => root.navigate('Paywall', { source: 'ad' })} />

      <Disclaimer />
    </Screen>
  );
}

/** Kademe arması: altı kademe, altı Roma rakamı. */
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'] as const;

const styles = StyleSheet.create({
  headerAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  totalCard: {
    gap: spacing.sm,
    padding: spacing.lg - 4,
    backgroundColor: colors.ink,
    borderColor: colors.hairlineOnInk,
    borderRadius: radius.xl,
  },
  verdictRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  crest: {
    width: 46,
    height: 46,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.goldVivid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  crestNumeral: {
    fontFamily: fonts.display,
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: 0.5,
    color: colors.goldOnInk,
  },
  verdictText: { flex: 1, gap: 2 },
  verdictTitle: { color: colors.onInk },
  verdictLine: { color: colors.onInkMuted },
  verdictDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.hairlineOnInk,
    marginVertical: spacing.sm,
  },
  totalLabel: { color: colors.goldOnInk },
  totalValue: { color: colors.onInk },
  punchline: { color: colors.onInkMuted, marginBottom: spacing.xs },
  shareButton: { marginTop: spacing.sm },
  migrationCard: { gap: spacing.sm, borderColor: colors.goldVivid },
  migrationTitle: { color: colors.gold },
  migrationText: { color: colors.textMuted },
  shareHint: { color: colors.onInkMuted, textAlign: 'center' },
  gainPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairlineOnInk,
  },

  chartCard: { gap: spacing.md },
  gainCard: { gap: spacing.md },
  gainRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  gainBody: { flex: 1, gap: 2 },
  gainTitle: { color: colors.text },
  gainMuted: { color: colors.textMuted },
  gainValue: { alignItems: 'flex-end' },
  sectionTitle: { color: colors.text },
  section: { gap: spacing.sm },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { color: colors.gold, fontFamily: fonts.bodySemi },
  list: { gap: spacing.sm },

  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  pressed: { opacity: 0.7 },
});
