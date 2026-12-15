import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  Button,
  Card,
  Disclaimer,
  PaywallCard,
  SectionTitle,
} from '@/components';
import { Screen } from '@/components/Screen';
import type { RootStackParamList } from '@/navigation/types';
import { PREMIUM_FEATURES, PRODUCTS, subscriptionService } from '@/services';
import type { StoreKind, SubscriptionProduct } from '@/services';
import { useApp } from '@/store/AppContext';
import { colors, radius, spacing, typography } from '@/theme';
import { formatDate } from '@/utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'Paywall'>;

export function PaywallScreen({ navigation }: Props) {
  const { entitlement, isPremium, purchasePremium, restorePurchases, cancelPremium } = useApp();
  const [selected, setSelected] = useState(PRODUCTS[1]?.productId ?? PRODUCTS[0].productId);
  const [purchasing, setPurchasing] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [products, setProducts] = useState<SubscriptionProduct[]>(PRODUCTS);
  const [storeKind, setStoreKind] = useState<StoreKind | null>(null);

  // Mağazayı ekran açılırken yokluyoruz: fiyatlar ve "gerçek mi demo mu"
  // bilgisi oradan geliyor. Mağaza yoksa yer tutucu fiyatlarla kalıyoruz.
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    void subscriptionService
      .prepare()
      .then((status) => {
        if (!alive) return;
        setProducts(status.products);
        setStoreKind(status.kind);
        /**
         * Seçili ürün mağazanın listesinde yoksa (ör. Play'de yalnızca aylık
         * tanımlı) seçimi listede olana taşıyoruz. Yoksa düğme, mağazada
         * olmayan ürünü almaya çalışıp hata veriyordu.
         */
        setSelected((current) =>
          status.products.some((p) => p.productId === current)
            ? current
            : (status.products[status.products.length - 1]?.productId ?? current),
        );
      })
      .catch(() => {
        if (alive) setStoreKind('unavailable');
      });
    return () => {
      alive = false;
    };
  }, [attempt]);

  const realStore = storeKind === 'play-billing';
  const storeDown = storeKind === 'unavailable';
  const pricesFromStore = products.some((p) => p.priceFromStore);

  const handlePurchase = async () => {
    setPurchasing(true);
    try {
      await purchasePremium(selected);
      Alert.alert(
        'Premium sende!',
        realStore
          ? 'Aboneliğin açıldı. Yönetimi Google Play > Abonelikler’de.'
          : 'Şaka gibi ama demo. Gerçekten para ödemedin.',
      );
    } catch (error) {
      Alert.alert('Olmadı', error instanceof Error ? error.message : 'Bir terslik oldu.');
    } finally {
      setPurchasing(false);
    }
  };

  const handleRestore = async () => {
    setRestoring(true);
    try {
      // Sonucu çağrının DÖNDÜRDÜĞÜNDEN okuyoruz; ekrandaki `isPremium` çağrıdan
      // önceki hâl, başarılı geri yüklemede de "bulamadık" dedirtiyordu.
      const restored = await restorePurchases();
      Alert.alert(
        'Bakalım…',
        restored.active
          ? isPremium
            ? 'Zaten premium’sun, ekstra bir şey yok.'
            : 'Aboneliğini bulduk, premium yeniden açıldı.'
          : realStore || storeDown
            ? 'Bu hesapta açık bir abonelik bulamadık.'
            : 'Bu telefonda eski bir abonelik bulamadık. (Demo mağaza)',
      );
    } finally {
      setRestoring(false);
    }
  };

  return (
    <Screen
      title="KAPAMETRE Premium"
      subtitle={
        realStore
          ? 'Google Play · gerçek abonelik'
          : storeDown
            ? 'Google Play’e şu an ulaşılamıyor'
            : 'Demo mağaza · paran gitmiyor, merak etme'
      }
      onBack={() => navigation.goBack()}
    >
      {isPremium ? (
        <Card elevated style={styles.activeCard}>
          <Ionicons name="checkmark-circle" size={28} color={colors.green} />
          <SectionTitle icon="sparkles-outline" tone="gold">Premium sende</SectionTitle>
          <Text style={[typography.body, styles.muted]}>
            {entitlement.renewsAt
              ? `${formatDate(entitlement.renewsAt)} tarihinde yenilenecek`
              : entitlement.source === 'play-billing'
                ? 'Abonelik açık. Yenilenme tarihini Google Play gösteriyor.'
                : 'Abonelik açık.'}
          </Text>
          <Button
            label={entitlement.source === 'play-billing' ? 'Play’de yönet' : 'İptal et (demo)'}
            onPress={() => void cancelPremium()}
            variant="danger"
            fullWidth
          />
        </Card>
      ) : (
        <>
          <View style={styles.features}>
            {PREMIUM_FEATURES.map((feature) => (
              <View key={feature.key} style={styles.featureRow}>
                <View style={styles.featureIcon}>
                  <Ionicons name="sparkles-outline" size={16} color={colors.gold} />
                </View>
                <View style={styles.featureBody}>
                  <Text style={[typography.bodyStrong, styles.featureTitle]}>{feature.title}</Text>
                  <Text style={[typography.caption, styles.muted]}>{feature.description}</Text>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.products}>
            {products.map((product) => (
              <PaywallCard
                key={product.productId}
                product={product}
                selected={selected === product.productId}
                onSelect={() => setSelected(product.productId)}
              />
            ))}
          </View>

          {storeDown ? (
            <Card style={styles.noteCard}>
              <Text style={[typography.body, styles.muted]}>
                Google Play’e ulaşamadık, o yüzden şu an satın alma açamıyoruz. İnternetini ve
                Play hesabını kontrol edip tekrar dene.
              </Text>
              <Button
                label="Tekrar dene"
                icon="refresh-outline"
                onPress={() => {
                  setStoreKind(null);
                  setAttempt((n) => n + 1);
                }}
                variant="secondary"
                fullWidth
              />
            </Card>
          ) : (
            <Button
              label="Premium’a geç"
              icon="sparkles-outline"
              onPress={() => void handlePurchase()}
              loading={purchasing}
              disabled={storeKind == null}
              size="lg"
              fullWidth
            />
          )}

          <Pressable
            accessibilityRole="button"
            onPress={() => void handleRestore()}
            disabled={restoring}
            style={styles.restore}
          >
            <Text style={[typography.caption, styles.restoreText]}>
              {restoring ? 'Bakıyoruz…' : 'Eskiden almıştım, geri yükle'}
            </Text>
          </Pressable>
        </>
      )}

      <Card style={styles.noteCard}>
        <Text style={[typography.caption, styles.muted]}>
Premium sadece uygulama içi özellikleri açıyor. Paran olsun olmasın, listen yine telefonunda kalıyor — kimseyle paylaşmıyoruz.
        </Text>
      </Card>

      <Disclaimer
        text={
          realStore
            ? pricesFromStore
              ? 'Ödeme Google Play üzerinden alınır. İptal ve yenilenme Play > Abonelikler’den yönetilir.'
              : 'Ödeme Google Play üzerinden alınır. Fiyatlar mağazadan okunamadı, aşağıdakiler yer tutucu.'
            : storeDown
              ? 'Ödeme Google Play üzerinden alınır. Fiyatlar mağazadan okunamadı, yukarıdakiler yer tutucu.'
              : 'Fiyatlar göstermelik. Bu ekran gerçek bir ödeme başlatmıyor.'
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  activeCard: { gap: spacing.sm, alignItems: 'flex-start' },
  activeTitle: { color: colors.text },
  muted: { color: colors.textMuted },
  features: { gap: spacing.md },
  featureRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  featureIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.md,
    backgroundColor: colors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureBody: { flex: 1, gap: 2 },
  featureTitle: { color: colors.text },
  products: { gap: spacing.sm },
  restore: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  restoreText: { color: colors.textMuted, textDecorationLine: 'underline' },
  noteCard: { backgroundColor: colors.card },
});
