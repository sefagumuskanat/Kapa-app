/**
 * Gerçek AdMob SDK'sı (yalnızca Android/iOS).
 *
 * Neden ayrı dosya: `react-native-google-mobile-ads` native bir modül ve
 * web'de yok. Metro `.native`/`.web` uzantılarını kendisi seçtiği için
 * web derlemesi bu dosyayı hiç görmüyor; `dist-offline` çıktısı bozulmuyor.
 */
import mobileAds, {
  AdEventType,
  BannerAd,
  BannerAdSize,
  InterstitialAd,
  MaxAdContentRating,
} from 'react-native-google-mobile-ads';

export { AdEventType, BannerAd, BannerAdSize, InterstitialAd };

export const adsAvailable = true;

let started: Promise<unknown> | null = null;

/** SDK'yı bir kez başlat. Tekrar çağırmak zararsız. */
export function initAds(): Promise<unknown> {
  if (started) return started;
  started = mobileAds()
    .setRequestConfiguration({
      // Uygulama finansal içerik gösteriyor ama yetişkin içeriği değil.
      maxAdContentRating: MaxAdContentRating.T,
      tagForChildDirectedTreatment: false,
      tagForUnderAgeOfConsent: false,
    })
    .then(() => mobileAds().initialize());
  return started;
}
