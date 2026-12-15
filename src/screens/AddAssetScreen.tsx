import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  AdOverlay,
  Button,
  Card,
  CelebrationOverlay,
  Chip,
  Disclaimer,
  DynamicForm,
  Input,
  SectionTitle,
} from '@/components';
import { initialValues, validateFields } from '@/components/DynamicForm';
import { Screen } from '@/components/Screen';
import {
  ADD_GROUPS,
  AddGroup,
  AssetTypeDef,
  getAssetType,
  typesByCategory,
} from '@/catalog';
import { CATEGORY_TONE, Celebration, pickCelebration, UNKNOWN_VALUE_CELEBRATION } from '@/content/vibes';
import type { RootStackParamList } from '@/navigation/types';
import {
  adService,
  estimateRetention,
  formatYears,
  FREE_ASSET_LIMIT,
  inflationService,
  valuationService,
} from '@/services';
import { useApp } from '@/store/AppContext';
import { colors, elevation, fonts, radius, spacing, TOUCH_TARGET, typography } from '@/theme';
import { AcquisitionSource, Asset, AssetCondition } from '@/types';
import { CATEGORY_LABEL } from '@/utils/format';
import { createId, nowIso } from '@/utils/id';

type Props = NativeStackScreenProps<RootStackParamList, 'AddAsset'>;

type Step = 'group' | 'type' | 'details' | 'price';

const SOURCE_LABEL: Record<AcquisitionSource, string> = {
  purchase: 'Satın aldım',
  gift: 'Hediye geldi',
  inheritance: 'Miras',
  unknown: 'Hatırlamıyorum',
};

export function AddAssetScreen({ navigation, route }: Props) {
  const editingId = route.params?.assetId;
  const { assets, addAsset, updateAsset, isPremium, portfolio } = useApp();
  const editing = useMemo(
    () => assets.find((asset) => asset.id === editingId) ?? null,
    [assets, editingId],
  );

  const [step, setStep] = useState<Step>(editing ? 'details' : 'group');
  const [group, setGroup] = useState<AddGroup | null>(null);
  const [selectedType, setSelectedType] = useState<AssetTypeDef | null>(
    editing ? getAssetType(editing.typeId) : null,
  );
  // Ekleme öncesi reklam (premium'da AdOverlay kendini atlar).
  const [adPending, setAdPending] = useState(!editing);
  /**
   * Fiyat güncellerken çıkan reklam günde bir kez gösterilir.
   * 10 kalem güncelleyen kullanıcı 10 reklam görmesin diye.
   */
  const [updateAdPending, setUpdateAdPending] = useState(false);

  const [name, setName] = useState(editing?.name ?? '');
  const [values, setValues] = useState<Record<string, string>>(() =>
    initialValues(getAssetType(editing?.typeId)?.fields ?? [], editing?.attributes),
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState(editing?.notes ?? '');

  // Fiyat adımı
  const [purchasePrice, setPurchasePrice] = useState(
    editing?.lots[0]?.unitCost != null ? String(editing.lots[0].unitCost) : '',
  );
  const [purchaseUnknown, setPurchaseUnknown] = useState(
    editing != null && editing.lots.length > 0 && editing.lots[0].unitCost == null,
  );
  const [purchaseSource, setPurchaseSource] = useState<AcquisitionSource>(
    editing?.lots[0]?.source ?? 'purchase',
  );
  /**
   * Alış YILI. Tahmin motorunun olmazsa olmazı: bu olmadan "aldığım şey
   * bugün ne eder" hesaplanamaz, her varlık sıfır yaşında sayılır.
   * Gün/ay sormuyoruz — hedef kitle takvimle uğraşmasın, yıl yeter.
   */
  const [purchaseYear, setPurchaseYear] = useState(
    editing?.lots[0]?.acquiredAt ? String(new Date(editing.lots[0].acquiredAt).getFullYear()) : '',
  );
  const [saleValue, setSaleValue] = useState(
    editing?.declaredSaleValue != null ? String(editing.declaredSaleValue) : '',
  );
  const [fastPrice, setFastPrice] = useState(
    editing?.manualPrices ? String(editing.manualPrices.fast) : '',
  );
  const [normalPrice, setNormalPrice] = useState(
    editing?.manualPrices ? String(editing.manualPrices.normal) : '',
  );
  const [patientPrice, setPatientPrice] = useState(
    editing?.manualPrices ? String(editing.manualPrices.patient) : '',
  );

  // Alert her platformda görünmüyor (web'de hiç çıkmıyor); hatalar alan altında da yazılır.
  const [priceErrors, setPriceErrors] = useState<Record<string, string>>({});

  /**
   * Canlı tahmin önizlemesi. Kullanıcı alış fiyatı ve yılı girer girmez
   * rakamı görsün — "bugün ne eder" sorusunun cevabı ekranda belirsin diye.
   * Kaydetmeden önce gösteriyoruz ki girdiği kondisyonun etkisini görebilsin.
   */
  /** Kullanıcı kendi fiyatını girdi mi — girdiyse tahmin yalnızca bilgi amaçlı. */
  const hasOwnPrice =
    (parseNumber(saleValue) ?? 0) > 0 || (parseNumber(normalPrice) ?? 0) > 0;

  const estimatePreview = useMemo(() => {
    if (purchaseUnknown || !selectedType) return null;
    const cost = parseNumber(purchasePrice);
    const year = parseNumber(purchaseYear);
    if (cost == null || cost <= 0) return null;
    if (year == null || year < 1950 || year > CURRENT_YEAR) return null;

    const acquiredAt = acquiredAtFromYear(year);
    if (acquiredAt == null) return null;

    const inflation = inflationService.factorBetween(acquiredAt);
    const years = Math.max(0, (Date.now() - new Date(acquiredAt).getTime()) / (365.25 * 86_400_000));
    const depreciation = estimateRetention(
      selectedType.category,
      (values.durum as AssetCondition) ?? 'good',
      years,
      values,
    );
    /**
     * Fiyatı piyasadan çekilebilen kalemde (altın, gümüş, döviz, kripto)
     * enflasyon tahmini GÖSTERİLMEZ.
     *
     * Sebebi: bu kalemlerin fiyatı TÜFE'yi takip etmiyor, bambaşka
     * hareket ediyor. Ölçtük — 2023 ortasında 27.000 ₺'ye alınmış 3 çeyrek
     * için enflasyon tahmini 82.652 ₺ veriyordu, gerçek piyasa değeri ise
     * ~28.400 ₺. Üç kat sapma. Üstelik bu sayı, kullanıcının doldurması
     * gereken boş "güncel değer" kutusunun hemen üstünde duruyordu; yani
     * yanlış rakamı kutuya kopyalaması için davetiye çıkarıyorduk.
     *
     * Bu kalemlerde doğru rakam zaten erişilebilir: premium'da biz
     * çekiyoruz, ücretsiz sürümde kullanıcı kendi giriyor. Tahmin, gerçek
     * fiyatın BİLİNMEDİĞİ kalemler (araç, elektronik, mobilya…) içindir.
     */
    if (!depreciation.usesEstimate) return null;

    /**
     * `cost` TOPLAM alış bedelidir, birim fiyat değil — alanın etiketi de
     * öyle diyor. Burada eskiden ayrıca adetle çarpılıyordu; 3 çeyreği
     * 27.000 ₺'ye alan kullanıcıya önizlemede 81.000 ₺ gösteriyordu.
     * Kaydettikten sonraki rakam ise 27.000 ₺ çıkıyordu, yani kullanıcı
     * kaydetmeden önce gördüğü sayıyı kaydettikten sonra bulamıyordu.
     */
    return {
      value: cost * inflation.factor * depreciation.retention,
      years,
      factors: [
        `O günkü ${formatTl(cost)} bugün ${formatTl(cost * inflation.factor)} ediyor`,
        ...depreciation.factors,
      ],
    };
  }, [purchaseUnknown, purchasePrice, purchaseYear, selectedType, values]);
  const [saving, setSaving] = useState(false);
  /** Beklenmeyen kaydetme hatası — sessiz kalmasın diye ekranda yazılır. */
  const [saveError, setSaveError] = useState<string | null>(null);
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const [celebratedValue, setCelebratedValue] = useState<number | null>(null);

  useEffect(() => {
    if (!editing) return;
    let active = true;
    void adService.shouldShowUpdateAd(isPremium).then((show) => {
      if (active && show) setUpdateAdPending(true);
    });
    return () => {
      active = false;
    };
  }, [editing, isPremium]);

  const atFreeLimit = !isPremium && !editing && assets.length >= FREE_ASSET_LIMIT;
  const isAutoPriced =
    selectedType != null && (selectedType.pricing === 'metal' || selectedType.pricing === 'quote');

  /** Seçilen gruptaki türler — açılır listede bunlar görünür. */
  const groupTypes = useMemo(
    () => (group ? typesByCategory(group.category) : []),
    [group],
  );

  const chooseGroup = (next: AddGroup) => {
    setGroup(next);
    const types = typesByCategory(next.category);
    // Grupta tek tür varsa listeyi atlayıp doğrudan detaya geç.
    if (types.length === 1) {
      chooseType(types[0]);
      return;
    }
    setStep('type');
  };

  const chooseType = (type: AssetTypeDef) => {
    setSelectedType(type);
    setValues(initialValues(type.fields));
    if (!name.trim()) setName(type.label);
    setStep('details');
  };

  const goToPrice = () => {
    if (!selectedType) return;
    const errors = validateFields(selectedType.fields, values);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    if (!name.trim()) {
      Alert.alert('İsim lazım', 'Bu şeye bir isim ver ki listede tanıyalım.');
      return;
    }
    setStep('price');
  };

  const save = async () => {
    if (!selectedType) return;
    setSaveError(null);

    const errors: Record<string, string> = {};

    const parsedPurchase = purchaseUnknown ? null : parseNumber(purchasePrice);
    if (!purchaseUnknown && (parsedPurchase == null || parsedPurchase < 0)) {
      errors.purchase = 'Kaça aldığını yaz ya da “valla hatırlamıyorum” işaretle.';
    }

    const parsedYear = purchaseUnknown ? null : parseNumber(purchaseYear);
    if (!purchaseUnknown) {
      if (parsedYear == null) {
        errors.year = 'Hangi yıl aldığını yaz — bugünkü değeri bundan hesaplıyoruz.';
      } else if (parsedYear < 1950 || parsedYear > CURRENT_YEAR) {
        errors.year = `1950 ile ${CURRENT_YEAR} arasında bir yıl yaz.`;
      }
    }

    /**
     * Alış fiyatı + yıl varsa bugünkü değeri TAHMİN edebiliyoruz, dolayısıyla
     * güncel değeri sormak zorunda değiliz. Kullanıcı yine de girerse onunki
     * geçerli olur — kendi bildiği fiyat her zaman modelden üstündür.
     *
     * Koşulu `estimatePreview`'ya bağlıyoruz, kendi başımıza yeniden
     * kurmuyoruz: ekranda tahmin kartı görünmüyorsa kaydederken de tahmine
     * güvenilmemeli. Eskiden iki yerde ayrı ayrı hesaplanıyordu ve
     * ayrışmışlardı — altın/döviz/kripto için kart gösterilmiyor olmasına
     * rağmen `canEstimate` true çıkıyor, böylece "güncel değer" alanı
     * zorunlu olmaktan çıkıyordu. Sonuç: kullanıcı altınını değer girmeden
     * kaydediyor, değerleme de enflasyon tahminine düşüyordu — 3 çeyrekte
     * 82.652 ₺ yazan, gerçeği ~28.400 ₺ olan o rakam.
     */
    const canEstimate = estimatePreview != null;

    let declaredSaleValue: number | null = null;
    let manualPrices: Asset['manualPrices'] = null;

    // Elle değer isteyen iki durum: manualSale türleri ve ücretsiz kademedeki
    // otomatik türler (premium olmadan piyasa fiyatı çekilmiyor).
    if (selectedType.pricing === 'manualSale' || (isAutoPriced && !isPremium)) {
      declaredSaleValue = parseNumber(saleValue);
      if ((declaredSaleValue == null || declaredSaleValue <= 0) && !canEstimate) {
        errors.sale = 'Bugün satsan kaça gider? Bir rakam yaz.';
      }
    }

    if (selectedType.pricing === 'manual3') {
      const fast = parseNumber(fastPrice);
      const normal = parseNumber(normalPrice);
      const patient = parseNumber(patientPrice);
      if (normal != null && normal > 0) {
        manualPrices = { fast: fast ?? normal, normal, patient: patient ?? normal };
      } else if (!canEstimate) {
        errors.normal = 'En azından “normal satarsam” rakamını yaz.';
      }
    }

    setPriceErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    try {
      const id = editing?.id ?? createId('asset');
      // Sıfıra bölmeye karşı: miktar her zaman pozitif olmalı. Formda zaten
      // sıfır kabul edilmiyor ama lot maliyeti buna bölündüğü için burada da
      // güvence altına alıyoruz — Infinity bir kullanıcıya gösterilemez.
      /**
       * Miktar alanının adı türe göre değişiyor: takıda `gram`, sikkede
       * `adet`, döviz ve kriptoda `miktar`. Burada `miktar` okunmadığı için
       * değer `undefined` kalıyor, parseNumber onun üstünde .replace()
       * çağırınca hata fırlatıyordu. Hatanın etrafında catch olmadığından
       * kullanıcı hiçbir şey görmüyordu: "Ekle gitsin"e basılıyor, ekran
       * kıpırdamıyor, varlık eklenmiyordu. Bütün kripto ve dövizler bu
       * yüzden hiç eklenemiyordu.
       *
       * Sıra korunuyor (adet → gram → miktar): hem gram hem adet tanımlayan
       * türlerde (külçe, takı) eskiden olduğu gibi adet önceliklidir.
       */
      const parsedQuantity = parseNumber(values.adet ?? values.gram ?? values.miktar);
      const quantity = parsedQuantity != null && parsedQuantity > 0 ? parsedQuantity : 1;

      const asset: Asset = {
        id,
        name: name.trim(),
        typeId: selectedType.id,
        category: selectedType.category,
        condition: (values.durum as AssetCondition) ?? editing?.condition ?? 'good',
        quantity,
        unit: selectedType.unit,
        attributes: values,
        components: [],
        lots: [
          {
            id: editing?.lots[0]?.id ?? createId('lot'),
            assetId: id,
            acquiredAt: acquiredAtFromYear(parsedYear) ?? editing?.lots[0]?.acquiredAt ?? nowIso(),
            /**
             * Lot'un miktarı varlığın miktarıdır. Eskiden buraya sabit 1
             * yazılıyordu; 20 gram altının detayında "1. alım · 1 gram"
             * görünüyordu. Modelde `unitCost` adı üstünde BİRİM maliyet ve
             * toplam `unitCost × quantity` diye hesaplanıyor, o yüzden
             * kullanıcının girdiği toplam bedeli miktara bölüyoruz —
             * böylece hem ekranda doğru miktar yazıyor hem de toplam
             * maliyet girilen rakamın aynısı çıkıyor.
             */
            quantity,
            unitCost: parsedPurchase == null ? null : parsedPurchase / quantity,
            currency: 'TRY',
            source: purchaseUnknown ? 'unknown' : purchaseSource,
          },
        ],
        declaredSaleValue,
        manualPrices,
        valueUpdatedAt: nowIso(),
        notes: notes.trim() || undefined,
        createdAt: editing?.createdAt ?? nowIso(),
        updatedAt: nowIso(),
        isArchived: false,
      };

      if (editing) {
        await updateAsset(asset);
        navigation.goBack();
        return;
      }

      await addAsset(asset);
      const snapshot = await valuationService.valuateAsset(asset, isPremium);
      setCelebration(
        snapshot.normalValue > 0 ? pickCelebration(snapshot.normalValue) : UNKNOWN_VALUE_CELEBRATION,
      );
      setCelebratedValue(snapshot.normalValue);
    } catch (error) {
      /**
       * Eskiden burada yalnızca `finally` vardı. Kaydetme sırasında bir hata
       * fırlarsa hiçbir yere yazılmıyor, kullanıcı da hiçbir şey görmüyordu —
       * düğme boşa basılmış gibi duruyordu. Artık hata ekrana çıkıyor.
       */
      setSaveError(
        error instanceof Error && error.message
          ? `Kaydedilemedi: ${error.message}`
          : 'Kaydedilemedi. Beklenmeyen bir hata oldu.',
      );
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.error('[KAPA] varlık kaydedilemedi', error);
      }
    } finally {
      setSaving(false);
    }
  };

  if (atFreeLimit) {
    return (
      <Screen title="Kasa doldu!" onBack={() => navigation.goBack()}>
        <Card style={styles.limitCard}>
          <Ionicons name="lock-closed-outline" size={36} color={colors.gold} />
          <Text style={[typography.heading, styles.limitTitle]}>Bedava sürüm doldu</Text>
          <Text style={[typography.body, styles.muted]}>
            Ücretsiz sürümde {FREE_ASSET_LIMIT} şey ekleyebiliyorsun. Bu kadar malın varsa
            premium'a geçme vaktin gelmiş demektir.
          </Text>
          <Button
            label="Premium'a bakayım"
            onPress={() => navigation.replace('Paywall', { source: 'asset-limit' })}
            fullWidth
          />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen
      title={editing ? 'Düzenle' : 'Ne ekliyoruz?'}
      subtitle={STEP_SUBTITLE[step]}
      onBack={() => (step === 'group' || editing ? navigation.goBack() : setStep(prevStep(step)))}
    >
      {/* Ekleme öncesi reklam — premium'da hiç açılmaz. */}
      <AdOverlay
        slot="before-update"
        visible={updateAdPending}
        onFinished={() => {
          setUpdateAdPending(false);
          void adService.markUpdateAdShown();
        }}
        onUpgrade={() => {
          setUpdateAdPending(false);
          void adService.markUpdateAdShown();
          navigation.navigate('Paywall', { source: 'update-ad' });
        }}
      />

      <AdOverlay
        slot="before-add"
        visible={adPending}
        onFinished={() => setAdPending(false)}
        onUpgrade={() => {
          setAdPending(false);
          navigation.navigate('Paywall', { source: 'before-add-ad' });
        }}
      />

      <CelebrationOverlay
        visible={celebration != null}
        content={celebration}
        assetName={name.trim()}
        addedValue={celebratedValue}
        newTotal={portfolio?.totals.normal ?? null}
        onDismiss={() => {
          setCelebration(null);
          navigation.goBack();
        }}
      />

      <StepBar current={step} />

      {/* 1 — Hangi tür varlık? */}
      {step === 'group' ? (
        <View style={styles.section}>
          <Text style={[typography.body, styles.muted]}>Ne ekliyoruz bakalım?</Text>
          <View style={styles.groupGrid}>
            {ADD_GROUPS.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`${item.label} ekle`}
                onPress={() => chooseGroup(item)}
                style={({ pressed }) => [styles.groupTile, pressed && styles.pressed]}
              >
                <View style={[styles.groupIconBox, { backgroundColor: GROUP_TONE[CATEGORY_TONE[item.category]].bg }]}>
                  <Ionicons name={item.icon} size={22} color={GROUP_TONE[CATEGORY_TONE[item.category]].fg} />
                </View>
                <Text style={[typography.bodyStrong, styles.groupLabel]} numberOfLines={1}>
                  {item.label}
                </Text>
                <Text style={[typography.caption, styles.groupHint]} numberOfLines={2}>
                  {item.hint}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {/* 2 — Gruptaki hangi ürün? */}
      {step === 'type' && group ? (
        <View style={styles.section}>
          <View style={styles.selectedBanner}>
            <View style={[styles.groupIconBox, { backgroundColor: GROUP_TONE[CATEGORY_TONE[group.category]].bg }]}>
              <Ionicons name={group.icon} size={20} color={GROUP_TONE[CATEGORY_TONE[group.category]].fg} />
            </View>
            <Text style={[typography.bodyStrong, styles.typeName]}>{group.label}</Text>
            <Pressable accessibilityRole="button" onPress={() => setStep('group')}>
              <Text style={[typography.caption, styles.link]}>Değiştir</Text>
            </Pressable>
          </View>

          <Text style={[typography.body, styles.muted]}>Hangisi?</Text>
          <View style={styles.list}>
            {groupTypes.map((type) => (
              <Pressable
                key={type.id}
                accessibilityRole="button"
                accessibilityLabel={type.label}
                onPress={() => chooseType(type)}
                style={({ pressed }) => [styles.typeRow, pressed && styles.pressed]}
              >
                <Text style={styles.typeEmoji}>{type.emoji}</Text>
                <View style={styles.typeBody}>
                  <Text style={[typography.bodyStrong, styles.typeName]}>{type.label}</Text>
                  <Text style={[typography.caption, styles.muted]} numberOfLines={1}>
                    {type.hint ?? PRICING_HINT[type.pricing]}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {/* 2 — Türe özel sorular */}
      {step === 'details' && selectedType ? (
        <View style={styles.section}>
          <View style={styles.selectedBanner}>
            <Text style={styles.typeEmoji}>{selectedType.emoji}</Text>
            <Text style={[typography.bodyStrong, styles.typeName]}>{selectedType.label}</Text>
            {!editing ? (
              <Pressable accessibilityRole="button" onPress={() => setStep(group ? 'type' : 'group')}>
                <Text style={[typography.caption, styles.link]}>Değiştir</Text>
              </Pressable>
            ) : null}
          </View>

          <Input
            label="Sen buna ne diyorsun?"
            placeholder="Annemin bileziği, kırmızı araba…"
            value={name}
            onChangeText={setName}
          />

          <DynamicForm
            fields={selectedType.fields}
            values={values}
            errors={fieldErrors}
            onChange={(key, value) => {
              setValues((current) => ({ ...current, [key]: value }));
              if (fieldErrors[key]) setFieldErrors((e) => ({ ...e, [key]: '' }));
            }}
          />

          <Input
            label="Not (isteğe bağlı)"
            placeholder="Faturası var, kutusu duruyor…"
            value={notes}
            onChangeText={setNotes}
            multiline
          />

          <Button label="Devam" onPress={goToPrice} fullWidth />
        </View>
      ) : null}

      {/* 3 — Fiyat */}
      {step === 'price' && selectedType ? (
        <View style={styles.section}>
          <Card style={styles.section}>
            <SectionTitle icon="wallet-outline" tone="purple">Kaça almıştın?</SectionTitle>
            <Text style={[typography.caption, styles.muted]}>
              Bunu kâr mı ettin zarar mı ettin hesaplamak için soruyoruz. Hatırlamıyorsan da
              olur, uydurmayız.
            </Text>

            <Input
              label="Alış fiyatı (toplam)"
              value={purchaseUnknown ? '' : purchasePrice}
              onChangeText={setPurchasePrice}
              keyboardType="decimal-pad"
              suffix="₺"
              editable={!purchaseUnknown}
              placeholder={purchaseUnknown ? 'Bilinmiyor' : '0'}
              error={priceErrors.purchase}
            />

            {/*
              Alış yılı — tahminin can damarı. Elle yazmak yerine önce hızlı
              şıklar veriyoruz; çoğu kullanıcı son birkaç yıl içinde almıştır.
            */}
            {!purchaseUnknown ? (
              <View>
                <Text style={[typography.caption, styles.muted]}>Ne zaman aldın?</Text>
                <View style={styles.chipRow}>
                  {[0, 1, 2, 3].map((back) => {
                    const year = CURRENT_YEAR - back;
                    return (
                      <Chip
                        key={year}
                        label={back === 0 ? 'Bu sene' : back === 1 ? 'Geçen sene' : String(year)}
                        selected={purchaseYear === String(year)}
                        onPress={() => {
                          setPurchaseYear(String(year));
                          setPriceErrors((e) => ({ ...e, year: '' }));
                        }}
                      />
                    );
                  })}
                </View>
                <Input
                  label="Alış yılı"
                  value={purchaseYear}
                  onChangeText={(text) => {
                    setPurchaseYear(text);
                    setPriceErrors((e) => ({ ...e, year: '' }));
                  }}
                  keyboardType="number-pad"
                  placeholder={String(CURRENT_YEAR)}
                  hint="Daha eskiyse yılı buraya yaz."
                  error={priceErrors.year}
                />
              </View>
            ) : null}

            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: purchaseUnknown }}
              onPress={() => {
                setPurchaseUnknown((v) => !v);
                setPriceErrors((e) => ({ ...e, purchase: '', year: '' }));
              }}
              style={({ pressed }) => [styles.checkRow, pressed && styles.pressed]}
            >
              <View style={[styles.checkbox, purchaseUnknown && styles.checkboxChecked]}>
                {purchaseUnknown ? (
                  <Ionicons name="checkmark" size={15} color={colors.onAccent} />
                ) : null}
              </View>
              <Text style={[typography.body, styles.checkLabel]}>Valla hatırlamıyorum</Text>
            </Pressable>

            <View>
              <Text style={[typography.caption, styles.muted]}>Nasıl geldi bu sana?</Text>
              <View style={styles.chipRow}>
                {(Object.keys(SOURCE_LABEL) as AcquisitionSource[]).map((item) => (
                  <Chip
                    key={item}
                    label={SOURCE_LABEL[item]}
                    selected={purchaseSource === item}
                    onPress={() => {
                      setPurchaseSource(item);
                      if (item !== 'purchase') setPurchaseUnknown(true);
                    }}
                    tone="green"
                  />
                ))}
              </View>
            </View>
          </Card>

          {/* Otomatik fiyatlanan: bilgi kartı */}
          {isAutoPriced && isPremium ? (
            <Card style={styles.autoCard}>
              <SectionTitle icon="trending-up-outline" tone="green">Fiyatı biz takip ederiz</SectionTitle>
              <Text style={[typography.body, styles.muted]}>
                Güncel piyasa fiyatına göre değerini kendimiz hesaplarız. Sen bir şey
                güncellemek zorunda değilsin.
              </Text>
            </Card>
          ) : null}

          {/* Ücretsiz kademede otomatik fiyat yok; değeri kullanıcı giriyor. */}
          {isAutoPriced && !isPremium ? (
            <Card style={styles.section}>
              <SectionTitle icon="pricetag-outline" tone="green">Bugün kaç para eder?</SectionTitle>
              <Text style={[typography.caption, styles.muted]}>
                Bunun fiyatını piyasadan çekebiliyoruz — istesek çekeriz, ama otomatik
                güncellemesi Premium’da. Ücretsiz sürümde değeri sen giriyorsun, biz de
                ara ara güncellemeni hatırlatıyoruz.
              </Text>
              <Input
                label="Toplam güncel değeri"
                value={saleValue}
                onChangeText={setSaleValue}
                keyboardType="decimal-pad"
                suffix="₺"
                error={priceErrors.sale}
              />
              <Button
                label="Otomatik olsun (Premium)"
                onPress={() => navigation.navigate('Paywall', { source: 'auto-price' })}
                variant="secondary"
                icon="sparkles-outline"
                fullWidth
              />
            </Card>
          ) : null}

          {/* Tek değer soranlar: pırlanta, ev, arsa */}
          {selectedType.pricing === 'manualSale' ? (
            <Card style={styles.section}>
              <SectionTitle icon="pricetag-outline" tone="green">Bugün kaça gider?</SectionTitle>
              <Text style={[typography.caption, styles.muted]}>
                {estimatePreview
                  ? 'Biliyorsan yaz, bilmiyorsan boş bırak — aşağıdaki tahmini kullanırız.'
                  : 'Bunun piyasa fiyatını otomatik bulamıyoruz, o yüzden sana soruyoruz. Zaman zaman güncellemeni hatırlatacağız.'}
              </Text>
              <Input
                label={estimatePreview ? 'Güncel satış değeri (isteğe bağlı)' : 'Güncel satış değeri'}
                value={saleValue}
                onChangeText={setSaleValue}
                keyboardType="decimal-pad"
                suffix="₺"
                error={priceErrors.sale}
              />
            </Card>
          ) : null}

          {/* Üç fiyat soranlar: araç, elektronik, hobi… */}
          {selectedType.pricing === 'manual3' ? (
            <Card style={styles.section}>
              <Text style={[typography.subheading, styles.cardTitle]}>
                {estimatePreview ? 'Fiyatı sen biliyorsan' : 'Üç fiyat söyle'}
              </Text>
              <Text style={[typography.caption, styles.muted]}>
                {estimatePreview
                  ? 'Boş bırakırsan aşağıdaki tahmini kullanırız. Piyasayı biliyorsan senin rakamın geçer.'
                  : 'Marka-model listesi tutmak ciddi bir iş, o yüzden uydurmuyoruz. Sen söyle, biz toplayalım.'}
              </Text>
              <Input
                label="Acil satarsam"
                value={fastPrice}
                onChangeText={setFastPrice}
                keyboardType="decimal-pad"
                suffix="₺"
              />
              <Input
                label="Normal satarsam"
                value={normalPrice}
                onChangeText={setNormalPrice}
                keyboardType="decimal-pad"
                suffix="₺"
                hint={
                  estimatePreview
                    ? 'Boş bırakırsan tahmin kullanılır.'
                    : 'Karnende bu rakam kullanılır.'
                }
                error={priceErrors.normal}
              />
              <Input
                label="Alıcıyı beklersem"
                value={patientPrice}
                onChangeText={setPatientPrice}
                keyboardType="decimal-pad"
                suffix="₺"
              />
            </Card>
          ) : null}

          {/*
            Tahmin kartı — "aldığım şey bugün ne eder" sorusunun cevabı.
            Kullanıcı kendi fiyatını girdiyse tahmin devreden çıkar, bunu
            kartın kendisi söylüyor ki rakamın nereden geldiği belirsiz kalmasın.
          */}
          {estimatePreview ? (
            <Card style={[styles.section, styles.estimateCard]}>
              <Text style={[typography.subheading, styles.cardTitle]}>
                Bize kalırsa bugün bu kadar eder
              </Text>
              <Text style={[typography.shout, styles.estimateValue]}>
                {formatTl(estimatePreview.value)}
              </Text>
              {estimatePreview.factors.map((factor) => (
                <Text key={factor} style={[typography.caption, styles.muted]}>
                  · {factor}
                </Text>
              ))}
              <Text style={[typography.caption, styles.estimateNote]}>
                {hasOwnPrice
                  ? 'Sen kendi fiyatını girdin, karnende o kullanılacak. Bu sadece bizim tahminimiz.'
                  : 'Bu bir tahmin — enflasyon ve eskimeden hesaplandı, kesin fiyat değil. Gerçeğini biliyorsan yukarıya yaz, seninki geçerli olsun.'}
              </Text>
            </Card>
          ) : null}

          {saveError ? (
            <Text style={[typography.bodyStrong, styles.saveError]}>{saveError}</Text>
          ) : null}

          <Button
            label={editing ? 'Kaydet' : 'Ekle gitsin'}
            onPress={() => void save()}
            loading={saving}
            size="lg"
            fullWidth
          />
          <Disclaimer />
        </View>
      ) : null}
    </Screen>
  );
}

function formatTl(value: number): string {
  return `${Math.round(value).toLocaleString('tr-TR')} ₺`;
}

const CURRENT_YEAR = new Date().getFullYear();

/**
 * Yıldan ISO tarih üretir. Gün/ay sormadığımız için ayı ortalıyoruz:
 * 1 Ocak demek o yılın tamamını eskimiş saymak, 31 Aralık demek hiç
 * eskimemiş saymak olurdu. İçinde bulunduğumuz yıl için "bugün" diyoruz,
 * çünkü gelecekteki bir tarih üretmek saçma olur.
 */
function acquiredAtFromYear(year: number | null): string | null {
  if (year == null) return null;
  if (year >= CURRENT_YEAR) return nowIso();
  return new Date(Date.UTC(year, 6, 1)).toISOString();
}

const PRICING_HINT: Record<string, string> = {
  metal: 'Fiyatını piyasadan biz takip ederiz.',
  quote: 'Kurunu piyasadan biz takip ederiz.',
  manualSale: 'Güncel değerini sen girersin.',
  manual3: 'Üç fiyatı sen belirlersin.',
};

const STEP_SUBTITLE: Record<Step, string> = {
  group: '1 / 4 · Neyi ekliyoruz?',
  type: '2 / 4 · Hangisi?',
  details: '3 / 4 · Detaylar',
  price: '4 / 4 · Fiyat',
};

const STEP_ORDER: Step[] = ['group', 'type', 'details', 'price'];

function prevStep(current: Step): Step {
  const index = STEP_ORDER.indexOf(current);
  return STEP_ORDER[Math.max(0, index - 1)];
}

function StepBar({ current }: { current: Step }) {
  const index = STEP_ORDER.indexOf(current);
  return (
    <View style={styles.steps}>
      {STEP_ORDER.map((step, i) => (
        <View key={step} style={[styles.stepBar, i <= index && styles.stepBarActive]} />
      ))}
    </View>
  );
}

/**
 * Türkçe yazımı okur: nokta binlik, virgül ondalık ayıracıdır.
 *
 * Ama herkes öyle yazmıyor. Eskiden bütün noktalar silindiği için nokta ile
 * yazılan ondalıklar sessizce bozuluyordu: `0.5` → 5, `0.0015` → 15. Kripto
 * küsuratla yazıldığı için bu 10.000 katlık hatalar demekti ve kullanıcıya
 * hiçbir uyarı vermiyordu.
 *
 * Kural: virgül varsa Türkçe yazımdır. Yoksa noktadan önce yalnızca `0`
 * varsa ondalıktır (kimse binliği 0 diye yazmaz), ya da noktadan sonra 3
 * haneden farklı sayıda hane varsa ondalıktır (`12.5`). Geri kalanı
 * binliktir (`1.234`, `1.234.567`).
 */
function parseNumber(input: string | null | undefined): number | null {
  if (input == null) return null;
  const cleaned = input.replace(/\s/g, '');
  if (!cleaned) return null;

  let normalized: string;
  if (cleaned.includes(',')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else {
    const parts = cleaned.split('.');
    const decimalDot =
      parts.length === 2 && (parts[0] === '0' || parts[0] === '' || parts[1].length !== 3);
    normalized = decimalDot ? cleaned : cleaned.replace(/\./g, '');
  }

  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

const GROUP_TONE = {
  gold: { fg: colors.gold, bg: colors.goldSoft },
  green: { fg: colors.green, bg: colors.greenSoft },
  cyan: { fg: colors.cyan, bg: colors.cyanSoft },
  purple: { fg: colors.purple, bg: colors.purpleSoft },
  neutral: { fg: colors.textMuted, bg: colors.skeleton },
} as const;

const styles = StyleSheet.create({
  estimateCard: { borderColor: colors.gold, backgroundColor: colors.goldSoft },
  estimateValue: { color: colors.text, textAlign: 'center' },
  estimateNote: { color: colors.textMuted, marginTop: spacing.xs },
  section: { gap: spacing.md },
  saveError: { color: colors.red },
  cardTitle: { color: colors.text },
  muted: { color: colors.textMuted },
  link: { color: colors.green, fontFamily: fonts.bodySemi },
  pressed: { opacity: 0.7 },

  steps: { flexDirection: 'row', gap: spacing.xs },
  stepBar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.border },
  stepBarActive: { backgroundColor: colors.green },

  chips: { gap: spacing.sm, paddingRight: spacing.md },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },

  list: { gap: spacing.sm },
  groupGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  groupTile: {
    width: '48%',
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...elevation.sm,
  },
  /**
   * Gümüş için ayrı bir renk simgesi yok: paletteki tonlar hep bir anlam
   * taşıyor (yeşil = iyi, kırmızı = hızlı satış), gümüşe onlardan birini
   * vermek yanlış sinyal olurdu. Nötr gri hem doğru hem de altının yanında
   * gerçekten gümüş duruyor.
   */
  groupIconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.purpleSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupLabel: { color: colors.text },
  groupHint: { color: colors.textMuted },
  typeRow: {
    minHeight: TOUCH_TARGET + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...elevation.sm,
  },
  typeEmoji: { fontSize: 24, lineHeight: 30 },
  typeBody: { flex: 1, gap: 2 },
  typeName: { color: colors.text },

  selectedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    ...elevation.sm,
  },

  autoCard: { gap: spacing.sm, backgroundColor: colors.greenSoft, borderColor: colors.green },

  checkRow: { minHeight: TOUCH_TARGET, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: colors.green, borderColor: colors.green },
  checkLabel: { color: colors.text, flex: 1 },

  limitCard: { gap: spacing.md, alignItems: 'flex-start' },
  limitEmoji: { fontSize: 40, lineHeight: 48 },
  limitTitle: { color: colors.text },
});
