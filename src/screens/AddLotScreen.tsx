import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Chip, ErrorState, Input, SectionTitle } from '@/components';
import { Screen } from '@/components/Screen';
import { getAssetType } from '@/catalog';
import type { RootStackParamList } from '@/navigation/types';
import { moneyToInput, quantityKey, quantityToInput, withLots } from '@/services';
import { useApp } from '@/store/AppContext';
import { colors, radius, spacing, typography } from '@/theme';
import { AcquisitionLot, AcquisitionSource } from '@/types';
import { monthsAgoInput, parsePurchaseDate, purchaseDateToInput } from '@/utils/date';
import { formatCurrency, formatQuantity, unitLabel } from '@/utils/format';
import { createId } from '@/utils/id';
import { parseNumber } from '@/utils/number';

type Props = NativeStackScreenProps<RootStackParamList, 'AddLot'>;

const SOURCES: { value: AcquisitionSource; label: string }[] = [
  { value: 'purchase', label: 'Satın aldım' },
  { value: 'gift', label: 'Hediye geldi' },
  { value: 'inheritance', label: 'Miras kaldı' },
];

/**
 * Var olan bir varlığa yeni alım ekler ya da bir alımı düzeltir.
 *
 * "Geçen ay 10 gram aldım, bugün 5 gram daha aldım" diyen kişi iki ayrı
 * altın kaydı açmak zorunda kalmasın diye var. İkisi aynı varlığın iki
 * alımı olarak durur; hangisinin ne kazandırdığı detay ekranında ayrı ayrı,
 * toplamı da kategori satırında görünür.
 */
export function AddLotScreen({ navigation, route }: Props) {
  const { assetId, lotId } = route.params;
  /** Akıllı eklemeden gelen taslak; yalnızca yeni alımda kullanılır. */
  const prefill = lotId ? undefined : route.params.prefill;
  const { assets, updateAsset } = useApp();

  const asset = useMemo(() => assets.find((item) => item.id === assetId) ?? null, [assets, assetId]);
  const editing = useMemo(
    () => asset?.lots.find((lot) => lot.id === lotId) ?? null,
    [asset, lotId],
  );
  const assetType = getAssetType(asset?.typeId);

  /** Ev, araba gibi miktarı olmayan türde alımın miktarı sorulmaz. */
  const hasQuantity = asset != null && quantityKey(asset.attributes, asset.unit) != null;
  const unit = asset ? unitLabel(asset.unit, assetType?.quote?.symbol) : '';

  const [quantity, setQuantity] = useState(
    editing
      ? quantityToInput(editing.quantity)
      : prefill?.quantity != null
        ? quantityToInput(prefill.quantity)
        : '',
  );
  const [dateText, setDateText] = useState(
    editing ? purchaseDateToInput(editing.acquiredAt) : (prefill?.dateText ?? monthsAgoInput(0)),
  );
  const [costUnknown, setCostUnknown] = useState(editing != null && editing.unitCost == null);
  const [cost, setCost] = useState(
    editing?.unitCost != null
      ? moneyToInput(editing.unitCost * editing.quantity)
      : prefill?.totalCost != null
        ? moneyToInput(prefill.totalCost)
        : '',
  );
  const [source, setSource] = useState<AcquisitionSource>(
    editing && editing.source !== 'unknown' ? editing.source : 'purchase',
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (!asset) {
    return (
      <Screen title="Alım" onBack={() => navigation.goBack()}>
        <ErrorState
          title="Böyle bir şeyin yok"
          description="Silinmiş olabilir. Geri dönelim mi?"
          onRetry={() => navigation.goBack()}
        />
      </Screen>
    );
  }

  const quickDates = [
    { label: 'Bugün', value: monthsAgoInput(0) },
    { label: 'Geçen ay', value: monthsAgoInput(1) },
    { label: '3 ay önce', value: monthsAgoInput(3) },
    { label: 'Geçen sene', value: String(new Date().getFullYear() - 1) },
  ];

  const save = async () => {
    const next: Record<string, string> = {};

    const parsedQuantity = hasQuantity ? parseNumber(quantity) : (editing?.quantity ?? 1);
    if (hasQuantity && (parsedQuantity == null || parsedQuantity <= 0)) {
      next.quantity = `Kaç ${unit} aldığını yaz.`;
    }

    const parsedDate = parsePurchaseDate(dateText);
    if (!parsedDate) {
      next.date = 'Tarihi 15.03.2024 gibi yaz. Gününü bilmiyorsan 03.2024 ya da sadece 2024 de olur.';
    }

    const parsedCost = costUnknown ? null : parseNumber(cost);
    if (!costUnknown && (parsedCost == null || parsedCost < 0)) {
      next.cost = 'Kaç para verdiğini yaz ya da “hatırlamıyorum” işaretle.';
    }

    setErrors(next);
    if (Object.keys(next).length > 0 || parsedQuantity == null || !parsedDate) return;

    const lot: AcquisitionLot = {
      id: editing?.id ?? createId('lot'),
      assetId: asset.id,
      acquiredAt: parsedDate.iso,
      quantity: parsedQuantity,
      // Model birim maliyet tutuyor; kullanıcı toplamı yazıyor, biz bölüyoruz.
      unitCost: parsedCost == null ? null : parsedCost / parsedQuantity,
      currency: 'TRY',
      source: costUnknown && source === 'purchase' ? 'unknown' : source,
      note: editing?.note,
    };

    const lots = editing
      ? asset.lots.map((candidate) => (candidate.id === editing.id ? lot : candidate))
      : [...asset.lots, lot];
    // Alımlar hep eskiden yeniye dizili dursun; "1. alım" en eskisi olsun.
    lots.sort((a, b) => new Date(a.acquiredAt).getTime() - new Date(b.acquiredAt).getTime());

    setSaving(true);
    setSaveError(null);
    try {
      await updateAsset(withLots(asset, lots));
      navigation.goBack();
    } catch (error) {
      setSaveError(
        error instanceof Error && error.message
          ? `Kaydedilemedi: ${error.message}`
          : 'Kaydedilemedi. Beklenmeyen bir hata oldu.',
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = () => {
    if (!editing) return;
    const doRemove = () => {
      void updateAsset(
        withLots(
          asset,
          asset.lots.filter((candidate) => candidate.id !== editing.id),
        ),
      ).then(() => navigation.goBack());
    };
    // Alert web'de hiç görünmüyor; orada tarayıcının kendi sorusunu kullanıyoruz.
    if (Platform.OS === 'web') {
      const ask = (globalThis as { confirm?: (message: string) => boolean }).confirm;
      if (!ask || ask('Bu alımı silelim mi? Varlığın miktarı da o kadar azalır.')) doRemove();
      return;
    }
    Alert.alert('Bu alımı silelim mi?', 'Varlığın miktarı da o kadar azalır.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: doRemove },
    ]);
  };

  /** Elle girilmiş güncel değer varsa miktarla birlikte ölçeklenecek; söyleyelim. */
  const hasManualValue =
    (asset.declaredSaleValue ?? 0) > 0 || (asset.manualPrices?.normal ?? 0) > 0;
  const perUnit =
    hasQuantity && !costUnknown
      ? (() => {
          const q = parseNumber(quantity);
          const c = parseNumber(cost);
          return q != null && q > 0 && c != null && c > 0 ? c / q : null;
        })()
      : null;

  return (
    <Screen
      title={editing ? 'Alımı düzelt' : 'Yeni alım'}
      subtitle={`${asset.name} · şu an ${formatQuantity(asset.quantity)} ${unit}`}
      onBack={() => navigation.goBack()}
    >
      {prefill ? (
        <Card style={styles.card}>
          <Text style={[typography.caption, styles.muted]}>
            Görselden okuduklarımızı yazdık. Kontrol et, yanlışsa düzelt; “Alımı ekle” demeden
            kaydedilmez.
          </Text>
        </Card>
      ) : null}

      <Card style={styles.card}>
        <SectionTitle icon="receipt-outline" tone="purple">
          {editing ? 'Bu alımın bilgileri' : 'Ne zaman, ne kadar, kaça?'}
        </SectionTitle>

        {hasQuantity ? (
          <Input
            label={`Kaç ${unit} aldın?`}
            value={quantity}
            onChangeText={(text) => {
              setQuantity(text);
              setErrors((e) => ({ ...e, quantity: '' }));
            }}
            keyboardType="decimal-pad"
            suffix={unit}
            placeholder="0"
            error={errors.quantity}
          />
        ) : null}

        <View>
          <Text style={[typography.caption, styles.muted]}>Ne zaman aldın?</Text>
          <View style={styles.chipRow}>
            {quickDates.map((option) => (
              <Chip
                key={option.label}
                label={option.label}
                selected={dateText === option.value}
                onPress={() => {
                  setDateText(option.value);
                  setErrors((e) => ({ ...e, date: '' }));
                }}
              />
            ))}
          </View>
          <Input
            label="Alış tarihi"
            value={dateText}
            onChangeText={(text) => {
              setDateText(text);
              setErrors((e) => ({ ...e, date: '' }));
            }}
            keyboardType="numbers-and-punctuation"
            placeholder="15.03.2024"
            hint="Gün.ay.yıl. Gününü bilmiyorsan 03.2024 ya da sadece 2024 yaz."
            error={errors.date}
          />
        </View>

        <Input
          label="Toplam kaç para verdin?"
          value={costUnknown ? '' : cost}
          onChangeText={(text) => {
            setCost(text);
            setErrors((e) => ({ ...e, cost: '' }));
          }}
          keyboardType="decimal-pad"
          suffix="₺"
          editable={!costUnknown}
          placeholder={costUnknown ? 'Bilinmiyor' : '0'}
          hint={
            perUnit != null
              ? `Yani ${unit} başına ${formatCurrency(perUnit)}.`
              : 'Bu alımın tamamına ödediğin para. Hediyeyse 0 yaz.'
          }
          error={errors.cost}
        />

        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: costUnknown }}
          onPress={() => {
            setCostUnknown((v) => !v);
            setErrors((e) => ({ ...e, cost: '' }));
          }}
          style={({ pressed }) => [styles.checkRow, pressed && styles.pressed]}
        >
          <View style={[styles.checkbox, costUnknown && styles.checkboxChecked]}>
            {costUnknown ? <Ionicons name="checkmark" size={15} color={colors.onAccent} /> : null}
          </View>
          <Text style={[typography.body, styles.checkLabel]}>Valla hatırlamıyorum</Text>
        </Pressable>

        <View>
          <Text style={[typography.caption, styles.muted]}>Nasıl geldi?</Text>
          <View style={styles.chipRow}>
            {SOURCES.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                selected={source === option.value}
                onPress={() => setSource(option.value)}
              />
            ))}
          </View>
        </View>

        {costUnknown ? (
          <Text style={[typography.caption, styles.warning]}>
            Fiyatını bilmediğimiz alımın kârını da bilemeyiz. Diğer alımların hesabı etkilenmez.
          </Text>
        ) : null}

        {hasQuantity && hasManualValue ? (
          <Text style={[typography.caption, styles.muted]}>
            Güncel değeri sen girmiştin; miktar değişince aynı birim fiyattan yeniden hesaplarız.
            Fiyat da değiştiyse detay ekranındaki “Fiyatı güncelle”den düzelt.
          </Text>
        ) : null}
      </Card>

      {saveError ? <Text style={[typography.caption, styles.error]}>{saveError}</Text> : null}

      <Button
        label={editing ? 'Kaydet' : 'Alımı ekle'}
        onPress={() => void save()}
        loading={saving}
        icon="checkmark"
        fullWidth
      />

      {editing && asset.lots.length > 1 ? (
        <Button label="Bu alımı sil" onPress={remove} variant="danger" icon="trash-outline" fullWidth />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  muted: { color: colors.textMuted },
  warning: { color: colors.gold },
  error: { color: colors.red },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  pressed: { opacity: 0.7 },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: colors.green, borderColor: colors.green },
  checkLabel: { color: colors.text, flex: 1 },
});
