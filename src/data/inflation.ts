/**
 * TÜFE (Tüketici Fiyat Endeksi) aylık yüzde değişim serisi.
 *
 * KAYNAK: TCMB — Tüketici Fiyatları (TÜİK verisi), endeks tabanı 2025=100
 *   https://www.tcmb.gov.tr/wps/wcm/connect/TR/TCMB+TR/Main+Menu/
 *   Istatistikler/Enflasyon+Verileri/Tuketici+Fiyatlari
 *
 * Bu sayılar elle yazılmadı, yukarıdaki sayfadan çekildi. Zincirlenerek
 * üretilen endeks, TCMB'nin ayrıca yayımladığı yıllık % değişim rakamlarının
 * tamamını (263 ayın hepsini) 0,35 puandan az sapmayla doğruluyor.
 *
 * NEDEN GEREKLİ: Türkiye'de ikinci el değeri alış fiyatına bakarak tahmin
 * etmek, TL'nin erimesini yok saymak demek. 2022'de 10.000 ₺'ye alınan
 * telefon bugün nominal olarak 10.000 ₺'den fazla eder — eşya eskidiği
 * halde. Reel amortismanı ancak enflasyon düzeltmesinden sonra uygulamak
 * anlamlı sonuç verir.
 *
 * GÜNCELLEME: TÜFE her ayın 3'ünde açıklanır. Seri bayatladıkça
 * InflationService güven skorunu düşürür ve son bilinen aydan sonrası için
 * düzeltme uygulamaz — uydurma ileri projeksiyon yapmaz.
 */

/** Serinin ilk ayı (YYYY-MM). */
export const TUFE_START_MONTH = '2005-01';

/** Serinin son ayı — bundan sonrası için düzeltme uygulanmaz. */
export const TUFE_AS_OF_MONTH = '2026-11';

export const TUFE_SOURCE_LABEL = 'TÜFE · TCMB/TÜİK';

/**
 * Aylık yüzde değişim, 2005-01 ayından başlayarak kronolojik sırada.
 * Satır başına 12 ay (bir takvim yılı).
 */
export const TUFE_MONTHLY_CHANGE: readonly number[] = [
  0.55, 0.02, 0.26, 0.71, 0.92, 0.10, -0.57, 0.85, 1.02, 1.79, 1.40, 0.42,
  0.75, 0.22, 0.27, 1.34, 1.88, 0.34, 0.85, -0.44, 1.29, 1.27, 1.29, 0.23,
  1.00, 0.43, 0.92, 1.21, 0.50, -0.24, -0.73, 0.02, 1.03, 1.81, 1.95, 0.22,
  0.80, 1.29, 0.96, 1.68, 1.49, -0.36, 0.58, -0.24, 0.45, 2.60, 0.83, -0.41,
  0.29, -0.34, 1.10, 0.02, 0.64, 0.11, 0.25, -0.30, 0.39, 2.41, 1.27, 0.53,
  1.85, 1.45, 0.58, 0.60, -0.36, -0.56, -0.48, 0.40, 1.23, 1.83, 0.03, -0.30,
  0.41, 0.73, 0.42, 0.87, 2.42, -1.43, -0.41, 0.73, 0.75, 3.27, 1.73, 0.58,
  0.56, 0.56, 0.41, 1.52, -0.21, -0.90, -0.23, 0.56, 1.03, 1.96, 0.38, 0.38,
  1.65, 0.30, 0.66, 0.42, 0.15, 0.76, 0.31, -0.10, 0.77, 1.80, 0.01, 0.46,
  1.98, 0.43, 1.13, 1.34, 0.40, 0.31, 0.45, 0.09, 0.14, 1.90, 0.18, -0.44,
  1.10, 0.71, 1.19, 1.63, 0.56, -0.51, 0.09, 0.40, 0.89, 1.55, 0.67, 0.21,
  1.82, -0.02, -0.04, 0.78, 0.58, 0.47, 1.16, -0.29, 0.18, 1.44, 0.52, 1.64,
  2.46, 0.81, 1.02, 1.31, 0.45, -0.27, 0.15, 0.52, 0.65, 2.08, 1.49, 0.69,
  1.02, 0.73, 0.99, 1.87, 1.62, 2.61, 0.55, 2.30, 6.30, 2.67, -1.44, -0.40,
  1.06, 0.16, 1.03, 1.69, 0.95, 0.03, 1.36, 0.86, 0.99, 2.00, 0.38, 0.74,
  1.35, 0.35, 0.57, 0.85, 1.36, 1.13, 0.58, 0.86, 0.97, 2.13, 2.30, 1.25,
  1.68, 0.91, 1.08, 1.68, 0.89, 1.94, 1.80, 1.12, 1.25, 2.39, 3.51, 13.58,
  11.10, 4.81, 5.46, 7.25, 2.98, 4.95, 2.37, 1.46, 3.08, 3.54, 2.88, 1.18,
  6.65, 3.15, 2.29, 2.39, 0.04, 3.92, 9.49, 9.09, 4.75, 3.43, 3.28, 2.93,
  6.70, 4.53, 3.16, 3.18, 3.37, 1.64, 3.23, 2.47, 2.97, 2.88, 2.24, 1.03,
  5.03, 2.27, 2.46, 3.00, 1.53, 1.37, 2.06, 2.04, 3.23, 2.55, 0.87, 0.89,
  4.84, 2.96, 1.94, 4.18, 1.71, 0.99, 1.78, 1.84, 1.84, 2.58, 1.11,
];
