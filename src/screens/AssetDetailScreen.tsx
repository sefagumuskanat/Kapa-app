import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  Button,
  Card,
  ConfidenceBar,
  Disclaimer,
  ErrorState,
  SectionTitle,
  SourceStamp,
  ValueCard,
} from '@/components';
import { Screen } from '@/components/Screen';
import type { RootStackParamList } from '@/navigation/types';
import { useApp } from '@/store/AppContext';
import { colors, fonts, spacing, typography } from '@/theme';
import { getAssetType, hasMarketPrice } from '@/catalog';
import { DELETE_ASSET } from '@/content/vibes';
import { quantityKey, summarizeGains } from '@/services';
import { AcquisitionSource } from '@/types';
import {
  CATEGORY_LABEL,
  CONDITION_LABEL,
  formatCurrency,
  formatPercent,
  formatRelativeTime,
  formatSignedCurrency,
  UNIT_LABEL,
  formatQuantity,
  unitLabel,
} from '@/utils/format';
import { formatPurchaseDate } from '@/utils/date';

type Props = NativeStackScreenProps<RootStackParamList, 'AssetDetail'>;

const SOURCE_LABEL: Record<AcquisitionSource, string> = {
  purchase: 'Satın alım',
  gift: 'Hediye',
  inheritance: 'Miras',
  unknown: 'Bilinmiyor',
};

export function AssetDetailScreen({ navigation, route }: Props) {
  const { assetId } = route.params;
  const { assets, valuations, deleteAsset, offline, isPremium } = useApp();

  const asset = useMemo(() => assets.find((item) => item.id === assetId) ?? null, [assets, assetId]);
  const valuation = valuations[assetId] ?? null;
  const assetType = getAssetType(asset?.typeId);
  const typeFields = assetType?.fields ?? [];
  /**
   * Burada iki ayrı soru var ve eskiden tek bayrakla karıştırılıyordu:
   *
   *   1. Bu kalemin fiyatı piyasadan ÇEKİLEBİLİR Mİ?  → canAutoPrice
   *      (altın, gümüş, döviz, kripto çekilebilir; ev, pırlanta, mobilya hayır)
   *   2. Bu kullanıcıda ÇEKİLİYOR MU?                  → canAutoPrice && isPremium
   *      (otomatik güncelleme premium özelliği)
   *
   * Eski kod yalnızca `pricing !== 'metal'` diye bakıyordu. Sonuçta iki yerde
   * kullanıcıya yalan söylüyordu: ücretsiz kademedeki altın sahibine
   * "fiyatını piyasadan çekemiyoruz" diyordu (çekebiliyoruz, çekmiyoruz —
   * farklı şey), premium kullanıcının dövizine de aynısını diyordu (hâlbuki
   * onunki canlı fiyattan hesaplanıyordu).
   */
  const canAutoPrice = hasMarketPrice(assetType);
  const autoPriceOn = canAutoPrice && isPremium;
  const needsManualUpdate = assetType != null && !autoPriceOn;

  /**
   * Alım alım kâr/zarar. Toplam da aynı satırlardan çıkıyor: fiyatı bilinen
   * alımlar toplanır, bilinmeyenler sayılıp ayrıca söylenir. Eskiden tek bir
   * alımın fiyatı meçhul diye varlığın tamamına "—" yazılıyordu.
   */
  const lotGains = useMemo(() => valuation?.lotGains ?? [], [valuation]);
  const gainByLot = useMemo(() => new Map(lotGains.map((lot) => [lot.lotId, lot])), [lotGains]);
  const totalGain = useMemo(() => summarizeGains(lotGains), [lotGains]);
  /** Ev, araba gibi miktarı olmayan türe "bir tane daha aldım" denmez. */
  const canAddLot = asset != null && quantityKey(asset.attributes, asset.unit) != null;

  if (!asset) {
    return (
      <Screen title="Varlık" onBack={() => navigation.goBack()}>
        <ErrorState
          title="Böyle bir şeyin yok"
          description="Silinmiş olabilir. Listeye dönelim mi?"
          onRetry={() => navigation.goBack()}
        />
      </Screen>
    );
  }

  const confirmDelete = () => {
    Alert.alert(
      DELETE_ASSET.title,
      DELETE_ASSET.body(asset.name),
      [
        { text: DELETE_ASSET.cancel, style: 'cancel' },
        {
          text: DELETE_ASSET.confirm,
          style: 'destructive',
          onPress: () => {
            void deleteAsset(asset.id).then(() => navigation.goBack());
          },
        },
      ],
    );
  };

  return (
    <Screen
      title={asset.name}
      subtitle={`${CATEGORY_LABEL[asset.category]} · ${formatQuantity(asset.quantity)} ${unitLabel(asset.unit, assetType?.quote?.symbol)} · ${
        CONDITION_LABEL[asset.condition]
      }`}
      offline={offline}
      onBack={() => navigation.goBack()}
      headerRight={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Düzenle"
          onPress={() => navigation.navigate('AddAsset', { assetId: asset.id })}
          style={styles.headerAction}
        >
          <Ionicons name="create-outline" size={20} color={colors.textMuted} />
        </Pressable>
      }
    >
      {/* Piyasa fiyatı belli kalemde tek kart; pazarlıkla satılanda üç senaryo. */}
      {canAutoPrice ? (
        <ValueCard
          scenario="normal"
          label="Güncel değeri"
          hint="Piyasa fiyatı belli; acele de etsen beklesen de aynı"
          value={valuation?.normalValue ?? 0}
          currency={valuation?.currency}
          emphasized
        />
      ) : (
        <View style={styles.valueStack}>
          <ValueCard
            scenario="normal"
            value={valuation?.normalValue ?? 0}
            currency={valuation?.currency}
            emphasized
          />
          <View style={styles.valueRow}>
            <ValueCard scenario="fast" value={valuation?.fastValue ?? 0} currency={valuation?.currency} />
            <ValueCard
              scenario="patient"
              value={valuation?.patientValue ?? 0}
              currency={valuation?.currency}
            />
          </View>
        </View>
      )}

      {/* Güven skoru + kaynak — sahte kesinlik yasağının görünür karşılığı. */}
      <Card style={styles.card}>
        <SectionTitle icon="speedometer-outline" tone="cyan">Ne kadar eminiz?</SectionTitle>
        <ConfidenceBar
          score={valuation?.confidenceScore ?? 0}
          factors={valuation?.confidenceFactors}
        />
        {valuation ? (
          <SourceStamp label={valuation.source.label} timestamp={valuation.sourceTimestamp} />
        ) : null}
      </Card>

      {/* Edinim kırılımı */}
      <Card style={styles.card}>
        <SectionTitle icon="receipt-outline" tone="purple">Kaça almıştın</SectionTitle>

        {asset.lots.length === 0 ? (
          <Text style={[typography.body, styles.muted]}>
            Alım bilgisi girmemişsin. O yüzden kâr mı zarar mı, bilemiyoruz.
          </Text>
        ) : (
          <View style={styles.lotList}>
            {asset.lots.map((lot, index) => {
              const lotGain = gainByLot.get(lot.id);
              return (
                <Pressable
                  key={lot.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${index + 1}. alımı düzelt`}
                  onPress={() => navigation.navigate('AddLot', { assetId: asset.id, lotId: lot.id })}
                  style={({ pressed }) => [styles.lotRow, pressed && styles.pressed]}
                >
                  <View style={styles.lotBody}>
                    <Text style={[typography.bodyStrong, styles.lotTitle]}>
                      {formatPurchaseDate(lot.acquiredAt)} · {formatQuantity(lot.quantity)}{' '}
                      {unitLabel(asset.unit, assetType?.quote?.symbol)}
                    </Text>
                    <Text style={[typography.caption, styles.muted]}>
                      {lot.unitCost == null
                        ? `${SOURCE_LABEL[lot.source]} · kaça aldığın meçhul`
                        : `${SOURCE_LABEL[lot.source]} · ${formatCurrency(
                            lot.unitCost * lot.quantity,
                            lot.currency,
                          )} verdin`}
                      {lotGain ? ` · bugün ${formatCurrency(lotGain.currentValue)}` : ''}
                      {lot.note ? ` · ${lot.note}` : ''}
                    </Text>
                  </View>
                  <View style={styles.lotGain}>
                    <Text
                      style={[
                        typography.bodyStrong,
                        {
                          color:
                            lotGain?.gain == null
                              ? colors.textFaint
                              : lotGain.gain >= 0
                                ? colors.green
                                : colors.red,
                        },
                      ]}
                    >
                      {lotGain?.gain == null ? '—' : formatSignedCurrency(lotGain.gain)}
                    </Text>
                    {lotGain?.gainRatio != null ? (
                      <Text style={[typography.caption, styles.muted]}>
                        {lotGain.gainRatio >= 0 ? '+' : '-'}
                        {formatPercent(Math.abs(lotGain.gainRatio), 1)}
                      </Text>
                    ) : null}
                  </View>
                  <Ionicons name="chevron-forward" size={14} color={colors.textFaint} />
                </Pressable>
              );
            })}
          </View>
        )}

        {canAddLot ? (
          <Button
            label="Yeni alım ekle"
            onPress={() => navigation.navigate('AddLot', { assetId: asset.id })}
            variant="secondary"
            icon="add"
            fullWidth
          />
        ) : null}

        <View style={styles.divider} />

        <View style={styles.summaryRow}>
          <Text style={[typography.body, styles.muted]}>Cebinden çıkan</Text>
          <Text style={[typography.bodyStrong, styles.summaryValue]}>
            {totalGain.gain == null ? 'Bilmiyoruz' : formatCurrency(totalGain.cost)}
          </Text>
        </View>

        <View style={styles.summaryRow}>
          <Text style={[typography.body, styles.muted]}>
            {asset.lots.length > 1 ? 'Toplam kâr mı, zarar mı?' : 'Kâr mı, zarar mı?'}
          </Text>
          <Text
            style={[
              typography.bodyStrong,
              {
                color:
                  totalGain.gain == null
                    ? colors.textFaint
                    : totalGain.gain >= 0
                      ? colors.green
                      : colors.red,
              },
            ]}
          >
            {totalGain.gain == null
              ? '—'
              : `${formatSignedCurrency(totalGain.gain)}${
                  totalGain.gainRatio != null
                    ? ` (${totalGain.gainRatio >= 0 ? '+' : '-'}${formatPercent(
                        Math.abs(totalGain.gainRatio),
                        1,
                      )})`
                    : ''
                }`}
          </Text>
        </View>

        {totalGain.unknownLotCount > 0 && asset.lots.length > 0 ? (
          <Text style={[typography.caption, styles.warning]}>
            {totalGain.gain == null
              ? 'Kaça aldığını bilmiyoruz. Uydurmaktansa söylememeyi tercih ediyoruz.'
              : `${totalGain.unknownLotCount} alımın fiyatı meçhul; o hesaba katılmadı. Yukarıdaki rakam sadece fiyatını bildiğimiz alımların.`}
          </Text>
        ) : null}

        {valuation?.source.kind === 'estimated' && totalGain.gain != null ? (
          <Text style={[typography.caption, styles.muted]}>
            Bugünkü değer tahmin olduğu için kâr/zarar da tahmin. Güncel değeri girersen kesinleşir.
          </Text>
        ) : null}
      </Card>

      {/* Türe özel bilgiler */}
      {typeFields.length > 0 ? (
        <Card style={styles.card}>
          <SectionTitle icon="list-outline" tone="purple">Bilgileri</SectionTitle>
          {typeFields.map((field) => {
            const raw = asset.attributes[field.key];
            if (!raw) return null;
            const option = field.options?.find((o) => o.value === raw);
            return (
              <View key={field.key} style={styles.summaryRow}>
                <Text style={[typography.body, styles.muted]}>{field.label}</Text>
                <Text style={[typography.bodyStrong, styles.summaryValue]}>
                  {option?.label ?? raw}
                  {field.suffix ? ` ${field.suffix}` : ''}
                </Text>
              </View>
            );
          })}
        </Card>
      ) : null}

      {/* Alt parçalar */}
      {asset.components.length > 0 ? (
        <Card style={styles.card}>
          <SectionTitle icon="cube-outline" tone="purple">Yanında gelenler</SectionTitle>
          {asset.components.map((component) => (
            <View key={component.id} style={styles.componentRow}>
              <Ionicons name="git-branch-outline" size={16} color={colors.textFaint} />
              <Text style={[typography.body, styles.componentName]} numberOfLines={1}>
                {component.name}
              </Text>
              <Text style={[typography.caption, styles.muted]}>
                {formatQuantity(component.quantity)} {UNIT_LABEL[component.unit]} ·{' '}
                {CONDITION_LABEL[component.condition]}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}

      {/* Elle güncellenen kalemler için hızlı güncelleme yolu */}
      {needsManualUpdate ? (
        <Card style={styles.card}>
          <SectionTitle icon="refresh-outline" tone="green">Değerini güncelle</SectionTitle>
          {/*
            İki ayrı doğru, iki ayrı cümle. Fiyatı çekilebilen kaleme
            "çekemiyoruz" demek yalan; çekilemeyen kaleme "premium'la çekeriz"
            demek de yalan. Hangisiyse onu yazıyoruz.
          */}
          <Text style={[typography.body, styles.muted]}>
            {canAutoPrice
              ? 'Bunun fiyatını piyasadan çekebiliyoruz — otomatik güncellemesi Premium’da. Ücretsiz sürümde değeri sen giriyorsun. Son güncelleme: '
              : 'Bunun piyasada tek tek takip edilen bir fiyatı yok; Premium’da da olmayacak. O yüzden değerini sana soruyoruz. Son güncelleme: '}
            {formatRelativeTime(asset.valueUpdatedAt ?? asset.updatedAt)}.
          </Text>
          <Button
            label="Fiyatı güncelle"
            onPress={() => navigation.navigate('AddAsset', { assetId: asset.id })}
            variant="secondary"
            icon="refresh"
            fullWidth
          />

          {/*
            Fiyatı çekilebilen ama ücretsiz kademede olduğu için çekilmeyen
            kalem. Kullanıcıya neden elle girdiğini söylemezsek, uygulamanın
            beceremediğini sanır. Söylerken de abartmıyoruz: premium'un
            yaptığı iş bu kalemin fiyatını kendisinin güncellemesi, başka
            bir şey vadetmiyoruz.
          */}
          {canAutoPrice ? (
            <View style={styles.upsell}>
              <Text style={[typography.caption, styles.upsellText]}>
                İstesek çekeriz: Premium alırsan bunu elle girmene gerek kalmaz,
                güncel piyasa fiyatından kendimiz hesaplarız.
              </Text>
              <Button
                label="Otomatik olsun (Premium)"
                onPress={() => navigation.navigate('Paywall', { source: 'auto-price' })}
                variant="secondary"
                icon="sparkles-outline"
                fullWidth
              />
            </View>
          ) : null}
        </Card>
      ) : (
        <Card style={styles.card}>
          <SectionTitle icon="trending-up-outline" tone="green">Otomatik takip</SectionTitle>
          <Text style={[typography.body, styles.muted]}>
            Bunun değerini piyasa fiyatından biz hesaplıyoruz; senin güncellemene gerek yok.
          </Text>
        </Card>
      )}

      {asset.notes ? (
        <Card style={styles.card}>
          <SectionTitle icon="create-outline" tone="purple">Notun</SectionTitle>
          <Text style={[typography.body, styles.muted]}>{asset.notes}</Text>
        </Card>
      ) : null}

      <Button
        label="Düzenle"
        onPress={() => navigation.navigate('AddAsset', { assetId: asset.id })}
        variant="secondary"
        icon="create-outline"
        fullWidth
      />
      <Button label="Sil gitsin" onPress={confirmDelete} variant="danger" icon="trash-outline" fullWidth />

      <Disclaimer />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  valueStack: { gap: spacing.sm },
  valueRow: { flexDirection: 'row', gap: spacing.sm },
  card: { gap: spacing.md },
  upsell: { gap: spacing.sm },
  upsellText: { color: colors.textMuted },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { color: colors.text },
  muted: { color: colors.textMuted },
  warning: { color: colors.gold },
  link: { color: colors.gold, fontFamily: fonts.bodySemi },

  lotList: { gap: spacing.sm },
  lotRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  lotGain: { alignItems: 'flex-end' },
  pressed: { opacity: 0.6 },
  lotBody: { flex: 1, gap: 2 },
  lotTitle: { color: colors.text },

  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  summaryValue: { color: colors.text },

  componentRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  componentName: { flex: 1, color: colors.text },
});
