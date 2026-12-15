import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { initAds } from '@/ads/mobileAds';
import { BrandMark, Wordmark } from '@/components/BrandMark';
import { RootNavigator } from '@/navigation/RootNavigator';
import { primeNotifications } from '@/services';
import { AppProvider } from '@/store/AppContext';
import { colors, spacing } from '@/theme';
import {
  Fraunces_500Medium,
  Fraunces_600SemiBold,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@/theme/typography';

export default function App() {
  /**
   * Bildirim davranışını açılışta bir kez kuruyoruz: uygulama ön plandayken
   * gelen hatırlatma varsayılan olarak hiç çizilmiyor. Hatırlatma bu
   * uygulamada kapatılamaz bir özellik olduğu için sessizce kaybolmamalı.
   */
  React.useEffect(() => {
    void primeNotifications();
    /**
     * Reklam SDK'sı açılışta başlatılıyor; ilk reklam isteği beklemesin.
     * Hata yutuluyor bilerek: reklam başlatılamadı diye uygulama açılmamazlık
     * edemez. Web'de bu çağrı zaten boş bir söz döndürüyor.
     */
    void initAds().catch(() => {});
  }, []);

  const [fontsLoaded, fontError] = useFonts({
    Fraunces_500Medium,
    Fraunces_600SemiBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  // Yazı tipi inemezse (yavaş bağlantı, bozuk asset) uygulama açılış ekranında
  // sonsuza kadar asılı kalmamalı. Sistem fontuyla devam etmek, hiç açılmamaktan iyidir.
  const ready = fontsLoaded || fontError != null;

  return (
    <SafeAreaProvider>
      <View style={styles.root}>
        {/* SDK 57'de Android edge-to-edge varsayılan; backgroundColor artık desteklenmiyor.
            Zemin rengini alttaki View veriyor. */}
        {/* Açık zemin: saat ve pil simgeleri koyu olmalı. */}
        <StatusBar style="dark" />
        {ready ? (
          <AppProvider>
            <RootNavigator />
          </AppProvider>
        ) : (
          <SplashPlaceholder />
        )}
      </View>
    </SafeAreaProvider>
  );
}

/** Yazı tipleri yüklenene kadar gösterilen açılış ekranı. */
function SplashPlaceholder() {
  return (
    <View style={styles.splash}>
      {/* Arma yol olarak çizilir; yazı tipi henüz hazır olmasa da doğru görünür. */}
      <BrandMark size={120} />
      <Wordmark width={190} tagline />
      <ActivityIndicator color={colors.gold} style={styles.splashSpinner} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.background,
  },
  splashSpinner: { marginTop: spacing.lg },
});
