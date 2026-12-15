import { Platform } from 'react-native';

/**
 * AdMob kimlikleri.
 *
 * Bu değerler SIR DEĞİLDİR — her APK'nın içinde açıkça duruyor, AdMob
 * konsolunda da herkese görünür. O yüzden depoda durmaları sorun değil;
 * gizlenmesi gereken şey yayıncı hesabının kendisi, kimlikler değil.
 *
 * Geliştirmede Google'ın test kimlikleri kullanılır: gerçek kimliklerle
 * test reklamı istemek AdMob politikalarına aykırı ve hesabı askıya
 * aldırabiliyor. __DEV__ ayrımı bu yüzden var, kolaylık için değil.
 */

const REAL = {
  androidAppId: 'ca-app-pub-5656937981726015~2274744197',
  banner: 'ca-app-pub-5656937981726015/1884550317',
  interstitial: 'ca-app-pub-5656937981726015/8202546659',
} as const;

/** Google'ın herkese açık test birimleri. */
const TEST = {
  banner: Platform.select({
    android: 'ca-app-pub-3940256099942544/6300978111',
    ios: 'ca-app-pub-3940256099942544/2934735716',
    default: 'ca-app-pub-3940256099942544/6300978111',
  }) as string,
  interstitial: Platform.select({
    android: 'ca-app-pub-3940256099942544/1033173712',
    ios: 'ca-app-pub-3940256099942544/4411468910',
    default: 'ca-app-pub-3940256099942544/1033173712',
  }) as string,
} as const;

export const ADMOB_APP_ID = REAL.androidAppId;

export const AD_UNITS = {
  banner: __DEV__ ? TEST.banner : REAL.banner,
  interstitial: __DEV__ ? TEST.interstitial : REAL.interstitial,
} as const;

/**
 * Reklamlar kişiselleştirilmiyor.
 *
 * Ürün sözü bu: "reklamcılar senin neyin olduğunu görmüyor". Kişiselleştirme
 * açılırsa bu cümle yalan olur. Ayrıca kişiselleştirilmemiş reklam, AB rıza
 * akışına (UMP) girmeden yayınlanabildiği için MVP'yi de sadeleştiriyor.
 */
export const NON_PERSONALIZED_ONLY = true;

/** Reklam SDK'sı yalnızca gerçek cihazda var; web dışa aktarımında yok. */
export const ADS_SUPPORTED = Platform.OS === 'android' || Platform.OS === 'ios';
