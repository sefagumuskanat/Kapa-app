import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, Input, SectionTitle } from '@/components';
import { Screen } from '@/components/Screen';
import { getAssetType } from '@/catalog';
import type { RootStackParamList, SmartPrefill } from '@/navigation/types';
import { ocrAvailable, pickAndRead } from '@/ocr/reader';
import type { PickSource } from '@/ocr/reader';
import { quantityKey } from '@/services';
import { draftHasAnything, parsePurchaseText } from '@/services/SmartAddParser';
import type { PurchaseDraft } from '@/services/SmartAddParser';
import { useApp } from '@/store/AppContext';
import { colors, spacing, typography } from '@/theme';
import { CATEGORY_LABEL, formatCurrency, formatQuantity, unitLabel } from '@/utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'SmartAdd'>;

type Status =
  | { kind: 'idle' }
  | { kind: 'reading' }
  | { kind: 'message'; text: string };

/**
 * Akıllı ürün ekleme.
 *
 * Fişin, faturanın ya da ekran görüntüsünün üzerindeki yazı okunur; tarih,
 * tutar, ürün, kategori ve miktar çıkarılıp ekleme formu DOLU açılır.
 * Burada hiçbir şey kaydedilmez: bu ekran yalnızca taslak hazırlar, son söz
 * formdaki "Ekle gitsin" düğmesindedir.
 */
export function SmartAddScreen({ navigation }: Props) {
  const { assets } = useApp();
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [draft, setDraft] = useState<PurchaseDraft | null>(null);
  /** Alım son üç gün içinde mi — öyleyse bugünkü değeri de ödenenle doldururuz. */
  const [fresh, setFresh] = useState(false);
  /** Okuyucudan gelen ham yazı; "ne okudun?" diye bakmak isteyene. Saklanmaz. */
  const [rawText, setRawText] = useState('');
  const [rawOpen, setRawOpen] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(!ocrAvailable);
  const [pasted, setPasted] = useState('');

  const type = getAssetType(draft?.typeId ?? undefined);

  /**
   * Aynı şeyden zaten varsa (Bitcoin'in kayıtlı, yine Bitcoin almışsın) yeni
   * kalem açmak yerine ona yeni alım olarak eklemeyi öneriyoruz: kâr/zarar
   * alım alım tutuluyor, ikisi tek varlığın iki alımı olmalı.
   *
   * Yalnızca birbirinin aynısı olan şeylerde (kripto, döviz, altın): yeni
   * aldığın iPhone 17, kayıtlı iPhone 15'in "ikinci alımı" değildir.
   */
  const existing = useMemo(
    () =>
      draft?.typeId && draft.quantityUnit != null
        ? (assets.find(
            (asset) =>
              asset.typeId === draft.typeId && quantityKey(asset.attributes, asset.unit) != null,
          ) ?? null)
        : null,
    [assets, draft],
  );

  const accept = (lines: string | string[]) => {
    const next = parsePurchaseText(lines);
    setRawText(Array.isArray(lines) ? lines.join('\n') : lines);
    setRawOpen(false);
    if (!draftHasAnything(next)) {
      setDraft(null);
      setStatus({
        kind: 'message',
        text: 'Bu yazıdan bir alışveriş çıkaramadık. Daha net bir görsel dene ya da elle ekle.',
      });
      return;
    }
    setDraft(next);
    setFresh(
      next.acquiredAt != null &&
        Date.now() - new Date(next.acquiredAt).getTime() < 3 * 86_400_000,
    );
    setStatus({ kind: 'idle' });
  };

  const read = async (source: PickSource) => {
    setStatus({ kind: 'reading' });
    const result = await pickAndRead(source);
    if (result.kind === 'cancelled') {
      setStatus({ kind: 'idle' });
    } else if (result.kind === 'denied') {
      setStatus({
        kind: 'message',
        text: 'Kamera izni vermedin. Fotoğrafı telefonun kamerasıyla çekip “Galeriden seç” ile de ekleyebilirsin.',
      });
    } else if (result.kind === 'error') {
      setStatus({
        kind: 'message',
        text: 'Görseli okuyamadık. Başka bir görsel dene ya da yazıyı yapıştır.',
      });
    } else if (result.lines.length === 0) {
      setStatus({
        kind: 'message',
        text: 'Görselde okunabilir yazı bulamadık. Daha yakından, düz ve aydınlık bir fotoğraf dene.',
      });
    } else {
      accept(result.lines);
    }
  };

  const prefill: SmartPrefill | null = draft
    ? {
        typeId: draft.typeId ?? undefined,
        name: draft.name ?? undefined,
        quantity: draft.quantity ?? undefined,
        quantityUnit: draft.quantityUnit ?? undefined,
        totalCost: draft.totalCost ?? undefined,
        dateText: draft.dateText ?? undefined,
        currentValue: fresh && draft.totalCost != null ? draft.totalCost : undefined,
      }
    : null;

  const unit = type ? unitLabel(type.unit, type.quote?.symbol) : '';

  return (
    <Screen
      title="Akıllı ekleme"
      subtitle="Fişten, faturadan, ekran görüntüsünden"
      onBack={() => navigation.goBack()}
    >
      {draft == null ? (
        <>
          <Card style={styles.card}>
            <SectionTitle icon="scan-outline" tone="purple">Görseli ver, formu biz dolduralım</SectionTitle>
            <Text style={[typography.body, styles.muted]}>
              Kripto aldığın ekranın görüntüsü, uygulamadan verdiğin siparişin ekranı, mağazadan
              aldığın fiş ya da fatura. Üzerindeki yazıyı okuyup ne aldığını, ne zaman ve kaça
              aldığını çıkarırız.
            </Text>

            {ocrAvailable ? (
              <>
                <Button
                  label="Galeriden seç"
                  icon="images-outline"
                  onPress={() => void read('library')}
                  loading={status.kind === 'reading'}
                  fullWidth
                />
                <Button
                  label="Fotoğraf çek"
                  icon="camera-outline"
                  onPress={() => void read('camera')}
                  variant="secondary"
                  disabled={status.kind === 'reading'}
                  fullWidth
                />
              </>
            ) : (
              <Text style={[typography.caption, styles.warning]}>
                Tarayıcıda görsel okunamıyor; bu özellik telefonda çalışır. Burada yazıyı
                yapıştırarak deneyebilirsin.
              </Text>
            )}

            {ocrAvailable && !pasteOpen ? (
              <Button
                label="Yazıyı yapıştırayım"
                icon="clipboard-outline"
                onPress={() => setPasteOpen(true)}
                variant="secondary"
                disabled={status.kind === 'reading'}
                fullWidth
              />
            ) : null}
          </Card>

          {pasteOpen ? (
            <Card style={styles.card}>
              <SectionTitle icon="clipboard-outline" tone="cyan">Yazıyı yapıştır</SectionTitle>
              <Text style={[typography.caption, styles.muted]}>
                Sipariş e-postasını ya da işlem özetini kopyalayıp buraya yapıştırabilirsin.
              </Text>
              <Input
                label="Fişin ya da ekranın yazısı"
                value={pasted}
                onChangeText={setPasted}
                multiline
                numberOfLines={6}
                placeholder={'BTC/TRY\nMiktar 0,0125 BTC\nToplam 43.125 TRY'}
                style={styles.pasteInput}
              />
              <Button
                label="Oku"
                icon="search-outline"
                onPress={() => accept(pasted)}
                disabled={pasted.trim().length === 0}
                fullWidth
              />
            </Card>
          ) : null}

          {status.kind === 'message' ? (
            <Card style={[styles.card, styles.messageCard]}>
              <View style={styles.row}>
                <Ionicons name="information-circle-outline" size={18} color={colors.gold} />
                <Text style={[typography.caption, styles.messageText]}>{status.text}</Text>
              </View>
            </Card>
          ) : null}

          <Card style={styles.card}>
            <Text style={[typography.caption, styles.muted]}>
              Görsel telefonundan çıkmıyor: yazıyı telefonun kendisi okuyor, biz görseli
              saklamıyoruz, hiçbir yere de göndermiyoruz. Okuduğumuz her şeyi kaydetmeden önce
              sana gösteriyoruz.
            </Text>
          </Card>
        </>
      ) : (
        <>
          <Card style={styles.card}>
            <SectionTitle icon="checkmark-done-outline" tone="green">Bulduklarımız</SectionTitle>
            <Found
              label="Ne almışsın"
              value={
                type
                  ? type.label === CATEGORY_LABEL[type.category]
                    ? type.label
                    : `${type.label} · ${CATEGORY_LABEL[type.category]}`
                  : null
              }
              missing="Çıkaramadık — türünü sen seçeceksin"
            />
            <Found label="Adı" value={draft.name} missing="Bulamadık" />
            <Found
              label="Ne kadar"
              value={draft.quantity != null ? `${formatQuantity(draft.quantity)} ${unit}`.trim() : null}
              missing={type && type.pricing !== 'manual3' && type.pricing !== 'manualSale' ? 'Okuyamadık' : '1 tane sayılır'}
            />
            <Found label="Ne zaman" value={draft.dateText} missing="Bulamadık" />
            <Found
              label="Kaça"
              value={draft.totalCost != null ? formatCurrency(draft.totalCost) : null}
              missing="Bulamadık"
            />

            {draft.notes.length > 0 ? (
              <View style={styles.notes}>
                {draft.notes.map((note) => (
                  <Text key={note} style={[typography.caption, styles.warning]}>
                    • {note}
                  </Text>
                ))}
              </View>
            ) : null}

            <Text style={[typography.caption, styles.muted]}>
              Daha hiçbir şey kaydedilmedi. Sonraki ekranda hepsini görüp düzeltebilir, eksik
              olanı yazabilir, istemediğini silebilirsin. “Ekle” demeden eklenmez.
            </Text>

            {rawText ? (
              <View>
                <Text
                  accessibilityRole="button"
                  onPress={() => setRawOpen((open) => !open)}
                  style={[typography.caption, styles.rawToggle]}
                >
                  {rawOpen ? 'Okunan yazıyı gizle' : 'Okunan yazıyı göster'}
                </Text>
                {rawOpen ? (
                  <Text selectable style={[typography.caption, styles.rawText]}>
                    {rawText}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </Card>

          {existing && prefill ? (
            <Button
              label={`${existing.name} kaydına alım olarak ekle`}
              icon="add-circle-outline"
              onPress={() =>
                navigation.replace('AddLot', {
                  assetId: existing.id,
                  prefill: {
                    quantity: prefill.quantity,
                    totalCost: prefill.totalCost,
                    dateText: prefill.dateText,
                  },
                })
              }
              fullWidth
            />
          ) : null}

          <Button
            label={existing ? 'Ayrı bir kalem olarak ekle' : 'Formu doldur, kontrol edeyim'}
            icon="create-outline"
            variant={existing ? 'secondary' : 'primary'}
            onPress={() => prefill && navigation.replace('AddAsset', { prefill })}
            fullWidth
          />
          <Button
            label="Başka görsel dene"
            icon="refresh"
            variant="secondary"
            onPress={() => {
              setDraft(null);
              setStatus({ kind: 'idle' });
            }}
            fullWidth
          />
        </>
      )}
    </Screen>
  );
}

function Found({ label, value, missing }: { label: string; value: string | null; missing: string }) {
  return (
    <View style={styles.foundRow}>
      <Ionicons
        name={value ? 'checkmark-circle' : 'help-circle-outline'}
        size={18}
        color={value ? colors.green : colors.textFaint}
      />
      <Text style={[typography.body, styles.foundLabel]}>{label}</Text>
      <Text
        style={[typography.bodyStrong, value ? styles.foundValue : styles.foundMissing]}
        numberOfLines={2}
      >
        {value ?? missing}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  muted: { color: colors.textMuted },
  warning: { color: colors.gold },
  row: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  rawToggle: { color: colors.green, fontWeight: '700', paddingVertical: 6 },
  rawText: { color: colors.textMuted, marginTop: 4 },
  messageCard: { backgroundColor: colors.goldSoft, borderColor: colors.gold },
  messageText: { flex: 1, color: colors.text },
  pasteInput: { minHeight: 120, textAlignVertical: 'top' },
  notes: { gap: 4 },
  foundRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 32 },
  foundLabel: { color: colors.textMuted, width: 96 },
  foundValue: { color: colors.text, flex: 1, textAlign: 'right' },
  foundMissing: { color: colors.textFaint, flex: 1, textAlign: 'right' },
});
