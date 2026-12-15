/**
 * Tip çözümlemesi için varsayılan dosya.
 *
 * Metro çalışma anında platforma göre `mobileAds.native.ts` veya
 * `mobileAds.web.ts` dosyasını seçiyor; bu dosya yalnızca TypeScript'in
 * `@/ads/mobileAds` içe aktarmasını çözebilmesi için var. Tipler native
 * sürümden geliyor, çünkü gerçek API o.
 *
 * Bileşenler yine de `adsAvailable` kontrolü yapmak zorunda: web'de bu
 * değer false ve `BannerAd` null oluyor.
 */
export * from './mobileAds.native';
