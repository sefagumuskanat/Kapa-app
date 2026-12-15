import { Platform } from 'react-native';

import { DEMO_BUILD } from './build';

/**
 * AdMob kimlikleri.
 *
 * Bu değerler SIR DEĞİLDİR — her APK'nın içinde açıkça duruyor, AdMob
 * konsolunda da herkese görünür. O yüzden depoda durmaları sorun değil;
 * gizlenmesi gereken şey yayıncı hesabının kendisi, kimlikler değil.
 *
 * Geliştirmede VE elden kurulan deneme paketinde Google'ın test kimlikleri
 * kullanılır: gerçek kimliklerle kendi telefonunda reklam açıp kapatmak
 * (hele yanlışlıkla tıklamak) AdMob politikalarına aykırı ve hesabı askıya
 * aldırabiliyor. Eskiden ayrım yalnızca __DEV__ idi; telefona elden kurulan
 * paket de "yayın" derlemesi olduğu için gerçek reklam istiyordu. Gerçek
 * kimlikler artık yalnızca mağazaya giden pakette (DEMO_BUILD kapalı).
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
  banner: DEMO_BUILD ? TEST.banner : REAL.banner,
  interstitial: DEMO_BUILD ? TEST.interstitial : REAL.interstitial,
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
