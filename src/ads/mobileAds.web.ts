/**
 * Web karşılığı: reklam SDK'sı yok.
 *
 * `dist-offline` gerçek bir teslimat (kurulumsuz çalışan sürüm) ve orada
 * reklam gösterilmiyor. Bileşenler `adsAvailable` false olduğunda gerçek
 * reklam yerine dürüst yer tutucu metni gösteriyor.
 */
import type { ComponentType } from 'react';

export const adsAvailable = false;

export const BannerAd: ComponentType<Record<string, unknown>> | null = null;

export const BannerAdSize = {
  ANCHORED_ADAPTIVE_BANNER: 'ANCHORED_ADAPTIVE_BANNER',
  BANNER: 'BANNER',
} as const;

export const AdEventType = {
  LOADED: 'loaded',
  CLOSED: 'closed',
  ERROR: 'error',
  OPENED: 'opened',
} as const;

interface NoopInterstitial {
  load(): void;
  show(): Promise<void>;
  addAdEventListener(type: string, listener: () => void): () => void;
  loaded: boolean;
}

export const InterstitialAd = {
  createForAdRequest(): NoopInterstitial {
    return {
      load() {},
      async show() {},
      addAdEventListener() {
        return () => {};
      },
      loaded: false,
    };
  },
};

export function initAds(): Promise<unknown> {
  return Promise.resolve(null);
}
