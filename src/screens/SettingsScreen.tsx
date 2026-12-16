import { Ionicons } from '@expo/vector-icons';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import {
  ActionRow,
  Card,
  Disclaimer,
  Section,
  SectionTitle,
  ToggleRow,
} from '@/components';
import { Screen } from '@/components/Screen';
import type { RootStackParamList, TabParamList } from '@/navigation/types';
import { FREQUENCY_LABEL, privacyService } from '@/services';
import { DEMO_BUILD } from '@/config/build';
import { useApp } from '@/store/AppContext';
import { colors, spacing, typography } from '@/theme';
import { DELETE_ALL, NOT_A_BANK, WHAT_WE_DO } from '@/content/vibes';
import { findProfession } from '@/data/professions';

type Props = BottomTabScreenProps<TabParamList, 'Settings'>;

export function SettingsScreen({}: Props) {
  const root = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {
    preferences,
    consent,
    entitlement,
    isPremium,
    assets,
    offline,
    profile,
    reminders,
    setReminderFrequency,
    signOut,
    updatePreferences,
    setRankConsent,
    deleteAllData,
    loadDemoData,
    setOffline,
  } = useApp();

  const [busy, setBusy] = useState(false);
  const inventory = privacyService.getDataInventory();

  const confirmDeleteAll = () => {
    Alert.alert(
      DELETE_ALL.title,
      DELETE_ALL.body(assets.length, 0),
      [
        { text: DELETE_ALL.cancel, style: 'cancel' },
        {
          text: DELETE_ALL.confirm,
          style: 'destructive',
          onPress: () => {
            setBusy(true);
            void deleteAllData()
              .then(() => Alert.alert('Tertemiz', 'Her şey silindi. Sıfırdan başlayabilirsin.'))
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  };

  /** Örnek liste mevcut listenin ÜSTÜNE yazar; liste doluysa önce soruyoruz. */
  const confirmLoadDemo = () => {
    if (assets.length === 0) {
      void loadDemoData();
      return;
    }
    Alert.alert(
      'Listenin üstüne yazılacak',
      `Şu an ${assets.length} kaydın var. Örnek liste bunların yerine geçer, geri alınmaz.`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Üstüne yaz', style: 'destructive', onPress: () => void loadDemoData() },
      ],
    );
  };

  const toggleBiometric = (value: boolean) => {
    if (!value) {
      void updatePreferences({ biometricLockEnabled: false });
      return;
    }
    setBusy(true);
    void privacyService
      .authenticateWithBiometrics()
      .then((result) => {
        if (result.success) void updatePreferences({ biometricLockEnabled: true });
        else Alert.alert('Olmadı', result.reason);
      })
      .finally(() => setBusy(false));
  };

  return (
    <Screen title="Ayarlar" subtitle="Ne nerede duruyor, kim ne görüyor" offline={offline}>
      <Section title="Hesap">
        <ActionRow
          icon="person-outline"
          title={profile ? profile.firstName : 'Hesap yok'}
          description={
            profile
              ? `${profile.birthYear} doğumlu · ${findProfession(profile.professionId)?.label ?? '—'}`
              : '—'
          }
          onPress={() => {}}
        />
        <ActionRow
          icon="log-out-outline"
          title="Çıkış yap"
          description="Hesabı bu cihazdan çıkarır. Varlıkların silinmez."
          onPress={() =>
            Alert.alert('Çıkış', 'Hesabından çıkmak istediğine emin misin?', [
              { text: 'Vazgeç', style: 'cancel' },
              { text: 'Çıkış yap', style: 'destructive', onPress: () => void signOut() },
            ])
          }
          tone="danger"
        />
      </Section>

      <Section title="Abonelik">
        <ActionRow
          icon={isPremium ? 'sparkles-outline' : 'ticket-outline'}
          title={isPremium ? 'Premium sende' : 'Bedava sürümdesin'}
          description={
            isPremium
              ? entitlement.source === 'play-billing'
                ? 'Aktif · Google Play aboneliği'
                : entitlement.source === 'access-code'
                  ? 'Aktif · erişim koduyla açıldı'
                  : 'Aktif · demo mağaza, ödeme alınmadı'
              : 'Fiyatlar kendiliğinden güncellenir, reklam çıkmaz. Başka bir şey vadetmiyoruz.'
          }
          onPress={() => root.navigate('Paywall', { source: 'settings' })}
        />
      </Section>

      <Section
        title="Gizlilik"
        footer="Sıralama tamamen sana kalmış. İstediğin an kapatırsın, kimse arayıp sormaz."
      >
        <ToggleRow
          icon="podium-outline"
          title="Sıralamaya katıl"
          description="Toplamının hangi basamakta olduğunu gösterir. Telefonda hesaplanır, hiçbir şey gönderilmez."
          value={consent.granted}
          onValueChange={(value) => void setRankConsent(value)}
        />
        <ActionRow
          icon="megaphone-outline"
          title={isPremium ? 'Reklam yok' : 'Reklamlar açık'}
          description={
            isPremium
              ? 'Premium olduğun için reklam gösterilmiyor. Açmak diye bir şey yok.'
              : 'Bedava sürümde reklamlar kapanmıyor — uygulamayı bunlar döndürüyor. Premium tek çıkış yolu.'
          }
          onPress={() => root.navigate('Paywall', { source: 'settings-ads' })}
        />
        {/*
          Parmak izi kilidi ve hata raporu henüz YAPILMADI: düğmeler bir tercihi
          kaydediyor ama ne uygulama kilitleniyor ne de bir rapor gidiyor.
          Çalışmayan bir kilidi mağaza sürümünde göstermek, kullanıcıya
          olmayan bir koruma vaat etmek olur. Yalnızca deneme kurulumunda
          görünürler.
        */}
        {DEMO_BUILD ? (
          <>
            <ToggleRow
              icon="finger-print-outline"
              title="Parmak izi kilidi"
              description="Henüz çalışmıyor; denemede yalnızca düğmesi var."
              value={preferences.biometricLockEnabled}
              onValueChange={toggleBiometric}
              disabled={busy}
            />
            <ToggleRow
              icon="pulse-outline"
              title="Anonim hata raporu"
              description="Henüz çalışmıyor; hiçbir rapor gönderilmiyor."
              value={preferences.anonymousDiagnosticsEnabled}
              onValueChange={(value) => void updatePreferences({ anonymousDiagnosticsEnabled: value })}
            />
          </>
        ) : null}
      </Section>

      <Card style={styles.card}>
        <SectionTitle icon="location-outline" tone="purple">Neyin nerede duruyor</SectionTitle>
        {inventory.map((entry) => (
          <View key={entry.key} style={styles.inventoryRow}>
            <Ionicons
              name={entry.location === 'device' ? 'phone-portrait-outline' : 'cloud-outline'}
              size={16}
              color={entry.location === 'device' ? colors.green : colors.gold}
            />
            <View style={styles.inventoryBody}>
              <Text style={[typography.bodyStrong, styles.inventoryTitle]}>{entry.label}</Text>
              <Text style={[typography.caption, styles.muted]}>{entry.description}</Text>
            </View>
          </View>
        ))}

      </Card>

      <Card style={styles.card}>
        <SectionTitle icon="lock-closed-outline" tone="green">Kayıtların nasıl korunuyor</SectionTitle>
        <Text style={[typography.caption, styles.warning]}>
          Dürüst olalım: kayıtların telefonunda, uygulamanın kendi alanında duruyor ve düz yazı
          olarak saklanmıyor, ama bu gerçek bir şifreleme değil. Asıl koruman telefonunun ekran
          kilidi. Telefonunu birine verirken dikkat et.
        </Text>
      </Card>

      <Section
        title="Fiyat hatırlatması"
        footer="Premium'da altını, dövizi ve kriptoyu biz takip ediyoruz. Kendi girdiğin fiyatlar ise zamanla eskir — o yüzden ara ara dürtüyoruz. Kapatılmıyor, sadece sıklığı değişiyor."
      >
        {(Object.keys(FREQUENCY_LABEL) as (keyof typeof FREQUENCY_LABEL)[]).map((key) => (
          <ActionRow
            key={key}
            icon={reminders.frequency === key ? 'checkmark-circle-outline' : 'alarm-outline'}
            title={FREQUENCY_LABEL[key]}
            description={reminders.frequency === key ? 'Şu an bu seçili' : undefined}
            onPress={() => void setReminderFrequency(key)}
          />
        ))}
      </Section>

      {DEMO_BUILD ? (
      <Section title="Demo" footer="Burası sadece demo sürümünde var.">
        <ActionRow
          icon="gift-outline"
          title="Örnek listeyi yükle"
          description="5 örnek eşya yükler. Mevcut listenin üstüne yazar."
          onPress={confirmLoadDemo}
        />
        <ToggleRow
          icon="cloud-offline-outline"
          title="İnternetsiz gibi yap"
          description="Uygulama internetsizken nasıl davranıyor, gör."
          value={offline}
          onValueChange={setOffline}
        />
      </Section>
      ) : null}

      <Section title="Veri" footer="Silince gerçekten gidiyor. Yedek falan tutmuyoruz.">
        <ActionRow
          icon="trash-outline"
          title="Her şeyi sil"
          description="Ne varsa gider. Geri dönüşü yok."
          onPress={confirmDeleteAll}
          tone="danger"
        />
      </Section>

      <Card style={styles.card}>
        <SectionTitle icon="help-circle-outline" tone="gold">Biz ne değiliz</SectionTitle>
        {NOT_A_BANK.map((item) => (
          <View key={item.text} style={styles.bulletRow}>
            <Ionicons name={item.icon} size={16} color={colors.textFaint} />
            <Text style={[typography.caption, styles.muted]}>{item.text}</Text>
          </View>
        ))}
        <View style={styles.divider} />
        <View style={styles.bulletRow}>
          <Ionicons name={WHAT_WE_DO.icon} size={16} color={colors.gold} />
          <Text style={[typography.caption, styles.muted]}>{WHAT_WE_DO.text}</Text>
        </View>
      </Card>

      <Disclaimer />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  cardTitle: { color: colors.text },
  muted: { color: colors.textMuted },
  warning: { color: colors.gold },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: spacing.xs },
  inventoryRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  inventoryBody: { flex: 1, gap: 2 },
  inventoryTitle: { color: colors.text },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metaValue: { color: colors.text },
  payloadRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 },
  payloadKey: { color: colors.textFaint },
  payloadValue: { color: colors.text },
  bulletRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  bulletEmoji: { fontSize: 14, lineHeight: 19 },
});
